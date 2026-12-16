import type { ParsedRepoUrl, RepoAnalysis, RepoCommitSummary } from '@/types/repo';
import { areNearDuplicateParagraphs } from '@/lib/post-generator/text-locale';
import { analyzeRepoVoice } from '@/lib/post-generator/voice-profiler';
import {
  extractManifestDescription,
  parseReadmeContent,
  selectSupplementaryDocPaths,
} from './readme-parser';
import { detectStackAndEngine } from './stack-detector';

const USER_AGENT = 'camis-game-dev-build-post/1.0';
const FETCH_TIMEOUT_MS = 12000;

export class RepoExtractionError extends Error {
  code: 'REPO_NOT_FOUND_OR_PRIVATE' | 'RATE_LIMITED' | 'NETWORK_ERROR' | 'INVALID_URL';

  constructor(
    code: 'REPO_NOT_FOUND_OR_PRIVATE' | 'RATE_LIMITED' | 'NETWORK_ERROR' | 'INVALID_URL',
    message: string
  ) {
    super(message);
    this.code = code;
  }
}

async function safeFetchText(url: string): Promise<{ status: number; text: string | null }> {
  try {
    const res = await fetch(url, {
      headers: { 'User-Agent': USER_AGENT },
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      cache: 'no-store',
    });
    if (!res.ok) {
      return { status: res.status, text: null };
    }
    return { status: res.status, text: await res.text() };
  } catch {
    return { status: 0, text: null };
  }
}

async function fetchFirstRawFile(
  owner: string,
  repo: string,
  branches: string[],
  candidates: string[]
): Promise<{ content: string | null; branchUsed: string; pathUsed: string | undefined }> {
  for (const branch of branches) {
    for (const filePath of candidates) {
      const url = `https://raw.githubusercontent.com/${owner}/${repo}/${branch}/${filePath}`;
      const res = await safeFetchText(url);
      if (res.status === 200 && res.text !== null) {
        return { content: res.text, branchUsed: branch, pathUsed: filePath };
      }
    }
  }
  return { content: null, branchUsed: branches[0] ?? 'main', pathUsed: undefined };
}

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .trim();
}

function extractMetaFromGitHubHtml(html: string): {
  description: string | null;
  topics: string[];
  defaultBranch: string | null;
} {
  const ogDescMatch = html.match(
    /<meta\s+(?:property="og:description"|name="description")\s+content="([^"]*)"/i
  );
  let description = ogDescMatch ? decodeHtmlEntities(ogDescMatch[1]) : null;
  if (description && description.includes('Contribute to ') && description.includes('creating an account on GitHub')) {
    description = null;
  }

  const topicMatches = [...html.matchAll(/href="\/topics\/([a-z0-9-]+)"/gi)];
  const topics = Array.from(new Set(topicMatches.map((m) => m[1].toLowerCase()))).slice(0, 8);

  const branchMatch = html.match(/"defaultBranch":"([^"]+)"/);
  const defaultBranch = branchMatch ? branchMatch[1] : null;

  return { description, topics, defaultBranch };
}

async function extractGitHubViaFallback(parsed: ParsedRepoUrl): Promise<RepoAnalysis> {
  const pageRes = await safeFetchText(parsed.canonicalUrl);
  if (pageRes.status === 404 || pageRes.status === 401) {
    throw new RepoExtractionError(
      'REPO_NOT_FOUND_OR_PRIVATE',
      'Repository not found or is private.'
    );
  }
  if (pageRes.status !== 200 || !pageRes.text) {
    throw new RepoExtractionError(
      'RATE_LIMITED',
      'Unable to fetch public GitHub repository due to rate limiting or network error.'
    );
  }

  const htmlMeta = extractMetaFromGitHubHtml(pageRes.text);
  const branchCandidates = htmlMeta.defaultBranch
    ? [htmlMeta.defaultBranch, 'main', 'master']
    : ['main', 'master'];

  const [
    readmeRes,
    packageJsonRes,
    pyprojectRes,
    requirementsRes,
    cargoRes,
    goModRes,
    unityVersionRes,
    unityManifestRes,
    godotRes,
    robloxRes,
  ] = await Promise.all([
    fetchFirstRawFile(parsed.owner, parsed.repo, branchCandidates, [
      'README.md',
      'readme.md',
      'README.MD',
      'README.pt-BR.md',
      'README.txt',
    ]),
    fetchFirstRawFile(parsed.owner, parsed.repo, branchCandidates, ['package.json']),
    fetchFirstRawFile(parsed.owner, parsed.repo, branchCandidates, ['pyproject.toml']),
    fetchFirstRawFile(parsed.owner, parsed.repo, branchCandidates, ['requirements.txt']),
    fetchFirstRawFile(parsed.owner, parsed.repo, branchCandidates, ['Cargo.toml']),
    fetchFirstRawFile(parsed.owner, parsed.repo, branchCandidates, ['go.mod']),
    fetchFirstRawFile(parsed.owner, parsed.repo, branchCandidates, ['ProjectSettings/ProjectVersion.txt']),
    fetchFirstRawFile(parsed.owner, parsed.repo, branchCandidates, ['Packages/manifest.json']),
    fetchFirstRawFile(parsed.owner, parsed.repo, branchCandidates, ['project.godot']),
    fetchFirstRawFile(parsed.owner, parsed.repo, branchCandidates, ['default.project.json']),
  ]);

  const readmeText = readmeRes.content ?? '';
  const parsedReadme = parseReadmeContent(readmeText, parsed.repo, {
    platform: 'github',
    namespacePath: parsed.namespacePath,
    branch: readmeRes.branchUsed,
    readmePath: readmeRes.pathUsed,
  });
  const manifestDescription = extractManifestDescription({
    packageJsonRaw: packageJsonRes.content,
    pyprojectRaw: pyprojectRes.content,
    cargoTomlRaw: cargoRes.content,
  });
  const finalDescription = htmlMeta.description ?? manifestDescription;
  const sourceDocuments: string[] = [];
  if (readmeRes.pathUsed && readmeText.trim()) sourceDocuments.push(readmeRes.pathUsed);

  const voiceProfile = analyzeRepoVoice({
    proseSamples: parsedReadme.proseSample ? [parsedReadme.proseSample] : [],
    sectionHeadings: parsedReadme.sectionHeadings,
    hasDocs: Boolean(readmeText.trim()),
    description: finalDescription,
  });

  const stackInfo = detectStackAndEngine({
    languages: [],
    treePaths: [],
    topics: htmlMeta.topics,
    readmeText,
    packageJsonRaw: packageJsonRes.content,
    pyprojectRaw: pyprojectRes.content,
    requirementsRaw: requirementsRes.content,
    cargoTomlRaw: cargoRes.content,
    goModRaw: goModRes.content,
    unityProjectVersionRaw: unityVersionRes.content,
    unityManifestRaw: unityManifestRes.content,
    godotProjectRaw: godotRes.content,
    robloxProjectRaw: robloxRes.content,
  });

  return {
    platform: 'github',
    owner: parsed.owner,
    name: parsed.repo,
    fullName: parsed.namespacePath,
    url: parsed.canonicalUrl,
    defaultBranch: readmeRes.branchUsed,
    description: finalDescription,
    cleanTitle: parsedReadme.cleanTitle,
    summaryParagraphs: parsedReadme.summaryParagraphs,
    features: parsedReadme.features,
    techStack: stackInfo.techStack,
    languages: stackInfo.techStack.slice(0, 4),
    gameEngine: stackInfo.gameEngine,
    projectCategory: stackInfo.projectCategory,
    topics: htmlMeta.topics,
    stars: 0,
    forks: 0,
    license: null,
    homepageUrl: parsedReadme.detectedDemoUrl,
    recentCommits: [],
    topDirectories: [],
    hasReadme: Boolean(readmeText.trim()),
    readmeLength: readmeText.length,
    readmeImages: parsedReadme.images,
    fetchedViaFallback: true,
    updatedAt: null,
    sectionHeadings: parsedReadme.sectionHeadings,
    sourceDocuments,
    voiceProfile,
    securityFilteredCount: parsedReadme.blockedSnippets,
  };
}

export async function extractGitHubRepository(parsed: ParsedRepoUrl): Promise<RepoAnalysis> {
  const apiBase = `https://api.github.com/repos/${parsed.owner}/${parsed.repo}`;

  let repoRes: Response;
  try {
    repoRes = await fetch(apiBase, {
      headers: {
        'User-Agent': USER_AGENT,
        Accept: 'application/vnd.github+json',
      },
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      cache: 'no-store',
    });
  } catch {
    return extractGitHubViaFallback(parsed);
  }

  if (repoRes.status === 404) {
    throw new RepoExtractionError(
      'REPO_NOT_FOUND_OR_PRIVATE',
      'Repository not found or is private.'
    );
  }

  if (repoRes.status === 403 || repoRes.status === 429) {
    return extractGitHubViaFallback(parsed);
  }

  if (!repoRes.ok) {
    return extractGitHubViaFallback(parsed);
  }

  const repoData = (await repoRes.json()) as {
    name: string;
    full_name: string;
    html_url: string;
    description: string | null;
    default_branch?: string;
    topics?: string[];
    stargazers_count?: number;
    forks_count?: number;
    homepage?: string | null;
    license?: { spdx_id?: string | null; name?: string | null } | null;
    private?: boolean;
    updated_at?: string | null;
  };

  if (repoData.private) {
    throw new RepoExtractionError(
      'REPO_NOT_FOUND_OR_PRIVATE',
      'Repository must be public.'
    );
  }

  const defaultBranch = repoData.default_branch || 'main';

  const [langsRes, commitsRes, treeRes] = await Promise.all([
    safeFetchText(`${apiBase}/languages`),
    safeFetchText(`${apiBase}/commits?per_page=5`),
    safeFetchText(`${apiBase}/git/trees/${encodeURIComponent(defaultBranch)}?recursive=1`),
  ]);

  let languages: string[] = [];
  if (langsRes.status === 200 && langsRes.text) {
    try {
      const langObj = JSON.parse(langsRes.text) as Record<string, number>;
      languages = Object.keys(langObj).slice(0, 6);
    } catch {
      languages = [];
    }
  }

  let recentCommits: RepoCommitSummary[] = [];
  if (commitsRes.status === 200 && commitsRes.text) {
    try {
      const commitsArr = JSON.parse(commitsRes.text) as Array<{
        sha?: string;
        commit?: { message?: string; author?: { date?: string } };
      }>;
      recentCommits = commitsArr
        .map((c) => ({
          sha: (c.sha ?? '').slice(0, 7),
          message: (c.commit?.message ?? '').split('\n')[0].trim(),
          date: c.commit?.author?.date ?? '',
        }))
        .filter((c) => Boolean(c.message));
    } catch {
      recentCommits = [];
    }
  }

  let treePaths: string[] = [];
  let topDirectories: string[] = [];
  if (treeRes.status === 200 && treeRes.text) {
    try {
      const treeJson = JSON.parse(treeRes.text) as {
        tree?: Array<{ path?: string; type?: string }>;
      };
      const entries = treeJson.tree ?? [];
      treePaths = entries.map((e) => e.path ?? '').filter(Boolean).slice(0, 350);
      topDirectories = entries
        .filter((e) => e.type === 'tree' && e.path && !e.path.includes('/'))
        .map((e) => e.path!)
        .slice(0, 10);
    } catch {
      treePaths = [];
    }
  }

  const findPathInTree = (candidates: string[]): string[] => {
    if (treePaths.length === 0) return candidates;
    const matched = candidates.filter((c) =>
      treePaths.some((p) => p.toLowerCase() === c.toLowerCase())
    );
    return matched.length > 0 ? matched : [];
  };

  const readmeCandidates =
    treePaths.length > 0
      ? treePaths.filter((p) => /^readme(\.[a-z0-9-]+)?\.(md|txt)$/i.test(p)).slice(0, 3)
      : ['README.md', 'readme.md', 'README.pt-BR.md'];

  const supplementaryPaths = selectSupplementaryDocPaths(treePaths, readmeCandidates[0]);

  const [
    readmeRes,
    packageJsonRes,
    pyprojectRes,
    requirementsRes,
    cargoRes,
    goModRes,
    unityVersionRes,
    unityManifestRes,
    godotRes,
    robloxRes,
    ...suppDocsRes
  ] = await Promise.all([
    fetchFirstRawFile(parsed.owner, parsed.repo, [defaultBranch], readmeCandidates.length ? readmeCandidates : ['README.md']),
    fetchFirstRawFile(parsed.owner, parsed.repo, [defaultBranch], findPathInTree(['package.json'])),
    fetchFirstRawFile(parsed.owner, parsed.repo, [defaultBranch], findPathInTree(['pyproject.toml'])),
    fetchFirstRawFile(parsed.owner, parsed.repo, [defaultBranch], findPathInTree(['requirements.txt'])),
    fetchFirstRawFile(parsed.owner, parsed.repo, [defaultBranch], findPathInTree(['Cargo.toml'])),
    fetchFirstRawFile(parsed.owner, parsed.repo, [defaultBranch], findPathInTree(['go.mod'])),
    fetchFirstRawFile(parsed.owner, parsed.repo, [defaultBranch], findPathInTree(['ProjectSettings/ProjectVersion.txt'])),
    fetchFirstRawFile(parsed.owner, parsed.repo, [defaultBranch], findPathInTree(['Packages/manifest.json'])),
    fetchFirstRawFile(parsed.owner, parsed.repo, [defaultBranch], findPathInTree(['project.godot'])),
    fetchFirstRawFile(parsed.owner, parsed.repo, [defaultBranch], findPathInTree(['default.project.json'])),
    ...supplementaryPaths.map((docPath) =>
      fetchFirstRawFile(parsed.owner, parsed.repo, [defaultBranch], [docPath])
    ),
  ]);

  const readmeText = readmeRes.content ?? '';
  const parsedReadme = parseReadmeContent(readmeText, repoData.name || parsed.repo, {
    platform: 'github',
    namespacePath: parsed.namespacePath,
    branch: defaultBranch,
    readmePath: readmeRes.pathUsed,
  });

  const mergedSummaries = [...parsedReadme.summaryParagraphs];
  const mergedFeatures = [...parsedReadme.features];
  const mergedHeadings = [...parsedReadme.sectionHeadings];
  const proseSamples: string[] = [];
  if (parsedReadme.proseSample) proseSamples.push(parsedReadme.proseSample);
  let blockedSnippets = parsedReadme.blockedSnippets;

  const sourceDocuments: string[] = [];
  if (readmeRes.pathUsed && readmeText.trim()) {
    sourceDocuments.push(readmeRes.pathUsed);
  }

  for (const suppRes of suppDocsRes) {
    if (!suppRes.content || !suppRes.content.trim()) continue;
    if (suppRes.pathUsed && suppRes.pathUsed !== readmeRes.pathUsed) {
      sourceDocuments.push(suppRes.pathUsed);
    }
    const parsedSupp = parseReadmeContent(suppRes.content, repoData.name || parsed.repo, {
      platform: 'github',
      namespacePath: parsed.namespacePath,
      branch: defaultBranch,
      readmePath: suppRes.pathUsed,
    });
    if (parsedSupp.proseSample) proseSamples.push(parsedSupp.proseSample);
    blockedSnippets += parsedSupp.blockedSnippets;
    for (const p of parsedSupp.summaryParagraphs) {
      if (
        mergedSummaries.length < 8 &&
        !mergedSummaries.some((existing) => areNearDuplicateParagraphs(existing, p))
      ) {
        mergedSummaries.push(p);
      }
    }
    for (const f of parsedSupp.features) {
      if (
        mergedFeatures.length < 12 &&
        !mergedFeatures.some((existing) => areNearDuplicateParagraphs(existing, f))
      ) {
        mergedFeatures.push(f);
      }
    }
    for (const h of parsedSupp.sectionHeadings) {
      if (
        mergedHeadings.length < 8 &&
        !mergedHeadings.some((existing) => existing.toLowerCase() === h.toLowerCase())
      ) {
        mergedHeadings.push(h);
      }
    }
  }

  const topics = (repoData.topics ?? []).map((t) => t.toLowerCase());

  const stackInfo = detectStackAndEngine({
    languages,
    treePaths,
    topics,
    readmeText,
    packageJsonRaw: packageJsonRes.content,
    pyprojectRaw: pyprojectRes.content,
    requirementsRaw: requirementsRes.content,
    cargoTomlRaw: cargoRes.content,
    goModRaw: goModRes.content,
    unityProjectVersionRaw: unityVersionRes.content,
    unityManifestRaw: unityManifestRes.content,
    godotProjectRaw: godotRes.content,
    robloxProjectRaw: robloxRes.content,
  });

  const cleanHomepage =
    repoData.homepage && repoData.homepage.trim().startsWith('http')
      ? repoData.homepage.trim()
      : parsedReadme.detectedDemoUrl;

  const spdx = repoData.license?.spdx_id;
  const license = spdx && spdx !== 'NOASSERTION' ? spdx : repoData.license?.name ?? null;

  const manifestDescription = extractManifestDescription({
    packageJsonRaw: packageJsonRes.content,
    pyprojectRaw: pyprojectRes.content,
    cargoTomlRaw: cargoRes.content,
  });
  const finalDescription = repoData.description?.trim() || manifestDescription;

  const voiceProfile = analyzeRepoVoice({
    proseSamples,
    sectionHeadings: mergedHeadings,
    hasDocs: sourceDocuments.length > 0,
    description: finalDescription,
    commits: recentCommits.map((c) => c.message),
  });

  return {
    platform: 'github',
    owner: parsed.owner,
    name: repoData.name || parsed.repo,
    fullName: repoData.full_name || parsed.namespacePath,
    url: repoData.html_url || parsed.canonicalUrl,
    defaultBranch,
    description: finalDescription,
    cleanTitle: parsedReadme.cleanTitle,
    summaryParagraphs: mergedSummaries,
    features: mergedFeatures,
    techStack: stackInfo.techStack,
    languages,
    gameEngine: stackInfo.gameEngine,
    projectCategory: stackInfo.projectCategory,
    topics,
    stars: repoData.stargazers_count ?? 0,
    forks: repoData.forks_count ?? 0,
    license,
    homepageUrl: cleanHomepage,
    recentCommits,
    topDirectories,
    hasReadme: Boolean(readmeText.trim()),
    readmeLength: readmeText.length,
    readmeImages: parsedReadme.images,
    fetchedViaFallback: false,
    updatedAt: repoData.updated_at ?? null,
    sectionHeadings: mergedHeadings,
    sourceDocuments,
    voiceProfile,
    securityFilteredCount: blockedSnippets,
  };
}
