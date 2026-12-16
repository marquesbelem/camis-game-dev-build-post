import type { ParsedRepoUrl, RepoAnalysis, RepoCommitSummary } from '@/types/repo';
import { areNearDuplicateParagraphs } from '@/lib/post-generator/text-locale';
import { analyzeRepoVoice } from '@/lib/post-generator/voice-profiler';
import { RepoExtractionError } from './github-provider';
import {
  extractManifestDescription,
  parseReadmeContent,
  selectSupplementaryDocPaths,
} from './readme-parser';
import { detectStackAndEngine } from './stack-detector';

const USER_AGENT = 'camis-game-dev-build-post/1.0';
const FETCH_TIMEOUT_MS = 12000;

async function safeFetchText(url: string): Promise<{ status: number; text: string | null }> {
  try {
    const res = await fetch(url, {
      headers: { 'User-Agent': USER_AGENT },
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      cache: 'no-store',
    });
    if (!res.ok) return { status: res.status, text: null };
    return { status: res.status, text: await res.text() };
  } catch {
    return { status: 0, text: null };
  }
}

async function fetchGitLabRaw(
  encodedPath: string,
  branch: string,
  filePath: string
): Promise<string | null> {
  const url = `https://gitlab.com/api/v4/projects/${encodedPath}/repository/files/${encodeURIComponent(
    filePath
  )}/raw?ref=${encodeURIComponent(branch)}`;
  const res = await safeFetchText(url);
  return res.status === 200 ? res.text : null;
}

export async function extractGitLabRepository(parsed: ParsedRepoUrl): Promise<RepoAnalysis> {
  const encodedPath = encodeURIComponent(parsed.namespacePath);
  const projectApi = `https://gitlab.com/api/v4/projects/${encodedPath}`;

  const projectRes = await safeFetchText(projectApi);
  if (projectRes.status === 404 || projectRes.status === 401 || projectRes.status === 403) {
    throw new RepoExtractionError(
      'REPO_NOT_FOUND_OR_PRIVATE',
      'GitLab project not found or is private.'
    );
  }
  if (projectRes.status !== 200 || !projectRes.text) {
    throw new RepoExtractionError('NETWORK_ERROR', 'Unable to reach GitLab public API.');
  }

  const project = JSON.parse(projectRes.text) as {
    name: string;
    path_with_namespace: string;
    web_url: string;
    description: string | null;
    default_branch?: string;
    topics?: string[];
    tag_list?: string[];
    star_count?: number;
    forks_count?: number;
    visibility?: string;
    last_activity_at?: string | null;
  };

  if (project.visibility && project.visibility !== 'public') {
    throw new RepoExtractionError('REPO_NOT_FOUND_OR_PRIVATE', 'GitLab project must be public.');
  }

  const defaultBranch = project.default_branch || 'main';

  const [langsRes, commitsRes, treeRes] = await Promise.all([
    safeFetchText(`${projectApi}/languages`),
    safeFetchText(`${projectApi}/repository/commits?per_page=5`),
    safeFetchText(`${projectApi}/repository/tree?recursive=true&per_page=100`),
  ]);

  let languages: string[] = [];
  if (langsRes.status === 200 && langsRes.text) {
    try {
      languages = Object.keys(JSON.parse(langsRes.text) as Record<string, number>).slice(0, 6);
    } catch {
      languages = [];
    }
  }

  let recentCommits: RepoCommitSummary[] = [];
  if (commitsRes.status === 200 && commitsRes.text) {
    try {
      const commitsArr = JSON.parse(commitsRes.text) as Array<{
        short_id?: string;
        title?: string;
        created_at?: string;
      }>;
      recentCommits = commitsArr
        .map((c) => ({
          sha: c.short_id ?? '',
          message: (c.title ?? '').trim(),
          date: c.created_at ?? '',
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
      const entries = JSON.parse(treeRes.text) as Array<{ path?: string; type?: string }>;
      treePaths = entries.map((e) => e.path ?? '').filter(Boolean);
      topDirectories = entries
        .filter((e) => e.type === 'tree' && e.path && !e.path.includes('/'))
        .map((e) => e.path!)
        .slice(0, 10);
    } catch {
      treePaths = [];
    }
  }

  const readmeCandidates = treePaths.filter((p) => /^readme(\.[a-z0-9-]+)?\.(md|txt)$/i.test(p));
  const readmeTarget = readmeCandidates[0] ?? 'README.md';
  const supplementaryPaths = selectSupplementaryDocPaths(treePaths, readmeTarget);

  const [
    readmeText,
    packageJsonRaw,
    pyprojectRaw,
    requirementsRaw,
    cargoTomlRaw,
    goModRaw,
    unityProjectVersionRaw,
    unityManifestRaw,
    godotProjectRaw,
    robloxProjectRaw,
    ...suppDocsTexts
  ] = await Promise.all([
    fetchGitLabRaw(encodedPath, defaultBranch, readmeTarget),
    treePaths.includes('package.json') ? fetchGitLabRaw(encodedPath, defaultBranch, 'package.json') : Promise.resolve(null),
    treePaths.includes('pyproject.toml') ? fetchGitLabRaw(encodedPath, defaultBranch, 'pyproject.toml') : Promise.resolve(null),
    treePaths.includes('requirements.txt') ? fetchGitLabRaw(encodedPath, defaultBranch, 'requirements.txt') : Promise.resolve(null),
    treePaths.includes('Cargo.toml') ? fetchGitLabRaw(encodedPath, defaultBranch, 'Cargo.toml') : Promise.resolve(null),
    treePaths.includes('go.mod') ? fetchGitLabRaw(encodedPath, defaultBranch, 'go.mod') : Promise.resolve(null),
    treePaths.includes('ProjectSettings/ProjectVersion.txt')
      ? fetchGitLabRaw(encodedPath, defaultBranch, 'ProjectSettings/ProjectVersion.txt')
      : Promise.resolve(null),
    treePaths.includes('Packages/manifest.json')
      ? fetchGitLabRaw(encodedPath, defaultBranch, 'Packages/manifest.json')
      : Promise.resolve(null),
    treePaths.includes('project.godot') ? fetchGitLabRaw(encodedPath, defaultBranch, 'project.godot') : Promise.resolve(null),
    treePaths.includes('default.project.json')
      ? fetchGitLabRaw(encodedPath, defaultBranch, 'default.project.json')
      : Promise.resolve(null),
    ...supplementaryPaths.map((docPath) => fetchGitLabRaw(encodedPath, defaultBranch, docPath)),
  ]);

  const parsedReadme = parseReadmeContent(readmeText ?? '', project.name || parsed.repo, {
    platform: 'gitlab',
    namespacePath: parsed.namespacePath,
    branch: defaultBranch,
    readmePath: readmeTarget,
  });

  const mergedSummaries = [...parsedReadme.summaryParagraphs];
  const mergedFeatures = [...parsedReadme.features];
  const mergedHeadings = [...parsedReadme.sectionHeadings];
  const proseSamples: string[] = [];
  if (parsedReadme.proseSample) proseSamples.push(parsedReadme.proseSample);
  let blockedSnippets = parsedReadme.blockedSnippets;

  const sourceDocuments: string[] = [];
  if (readmeText && readmeText.trim()) {
    sourceDocuments.push(readmeTarget);
  }

  suppDocsTexts.forEach((docContent, idx) => {
    if (!docContent || !docContent.trim()) return;
    const docPath = supplementaryPaths[idx];
    if (docPath && docPath !== readmeTarget) {
      sourceDocuments.push(docPath);
    }
    const parsedSupp = parseReadmeContent(docContent, project.name || parsed.repo, {
      platform: 'gitlab',
      namespacePath: parsed.namespacePath,
      branch: defaultBranch,
      readmePath: docPath,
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
  });

  const topics = (project.topics ?? project.tag_list ?? []).map((t) => t.toLowerCase());

  const stackInfo = detectStackAndEngine({
    languages,
    treePaths,
    topics,
    readmeText: readmeText ?? '',
    packageJsonRaw,
    pyprojectRaw,
    requirementsRaw,
    cargoTomlRaw,
    goModRaw,
    unityProjectVersionRaw,
    unityManifestRaw,
    godotProjectRaw,
    robloxProjectRaw,
  });

  const manifestDescription = extractManifestDescription({
    packageJsonRaw,
    pyprojectRaw,
    cargoTomlRaw,
  });
  const finalDescription = project.description?.trim() || manifestDescription;

  const voiceProfile = analyzeRepoVoice({
    proseSamples,
    sectionHeadings: mergedHeadings,
    hasDocs: sourceDocuments.length > 0,
    description: finalDescription,
    commits: recentCommits.map((c) => c.message),
  });

  return {
    platform: 'gitlab',
    owner: parsed.owner,
    name: project.name || parsed.repo,
    fullName: project.path_with_namespace || parsed.namespacePath,
    url: project.web_url || parsed.canonicalUrl,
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
    stars: project.star_count ?? 0,
    forks: project.forks_count ?? 0,
    license: null,
    homepageUrl: parsedReadme.detectedDemoUrl,
    recentCommits,
    topDirectories,
    hasReadme: Boolean(readmeText && readmeText.trim()),
    readmeLength: readmeText?.length ?? 0,
    readmeImages: parsedReadme.images,
    fetchedViaFallback: false,
    updatedAt: project.last_activity_at ?? null,
    sectionHeadings: mergedHeadings,
    sourceDocuments,
    voiceProfile,
    securityFilteredCount: blockedSnippets,
  };
}
