import type { ParsedRepoUrl, ParsedRepoUrlError } from '@/types/repo';

const GITHUB_RESERVED = new Set([
  'settings',
  'explore',
  'topics',
  'trending',
  'collections',
  'events',
  'sponsors',
  'marketplace',
  'features',
  'pricing',
  'login',
  'signup',
  'orgs',
  'users',
  'notifications',
  'pulls',
  'issues',
]);

const GITLAB_RESERVED = new Set([
  'explore',
  'dashboard',
  'users',
  'groups',
  'projects',
  'help',
  'admin',
  '-',
]);

export function parseRepoUrl(rawInput: string): ParsedRepoUrl | ParsedRepoUrlError {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    return { ok: false, errorCode: 'EMPTY_URL' };
  }

  let candidate = trimmed;
  if (candidate.startsWith('git@github.com:')) {
    candidate = `https://github.com/${candidate.slice('git@github.com:'.length)}`;
  } else if (candidate.startsWith('git@gitlab.com:')) {
    candidate = `https://gitlab.com/${candidate.slice('git@gitlab.com:'.length)}`;
  } else if (!/^https?:\/\//i.test(candidate)) {
    candidate = `https://${candidate}`;
  }

  let parsed: URL;
  try {
    parsed = new URL(candidate);
  } catch {
    return { ok: false, errorCode: 'INVALID_URL' };
  }

  const host = parsed.hostname.toLowerCase().replace(/^www\./, '');
  const segments = parsed.pathname
    .split('/')
    .map((s) => s.trim())
    .filter(Boolean);

  if (host === 'github.com') {
    if (segments.length < 2) {
      return { ok: false, errorCode: 'MISSING_REPO_PATH' };
    }
    const owner = segments[0];
    const repo = segments[1].replace(/\.git$/i, '');

    if (!owner || !repo || GITHUB_RESERVED.has(owner.toLowerCase())) {
      return { ok: false, errorCode: 'MISSING_REPO_PATH' };
    }

    return {
      ok: true,
      platform: 'github',
      owner,
      repo,
      namespacePath: `${owner}/${repo}`,
      canonicalUrl: `https://github.com/${owner}/${repo}`,
    };
  }

  if (host === 'gitlab.com') {
    const dashIndex = segments.indexOf('-');
    const cleanSegments = dashIndex >= 0 ? segments.slice(0, dashIndex) : segments;

    if (cleanSegments.length < 2) {
      return { ok: false, errorCode: 'MISSING_REPO_PATH' };
    }

    const owner = cleanSegments[0];
    const lastIndex = cleanSegments.length - 1;
    const repo = cleanSegments[lastIndex].replace(/\.git$/i, '');

    if (!owner || !repo || GITLAB_RESERVED.has(owner.toLowerCase())) {
      return { ok: false, errorCode: 'MISSING_REPO_PATH' };
    }

    const namespaceSegments = [...cleanSegments.slice(0, lastIndex), repo];
    const namespacePath = namespaceSegments.join('/');

    return {
      ok: true,
      platform: 'gitlab',
      owner,
      repo,
      namespacePath,
      canonicalUrl: `https://gitlab.com/${namespacePath}`,
    };
  }

  return { ok: false, errorCode: 'UNSUPPORTED_HOST' };
}
