import type { ParsedRepoUrl, ParsedRepoUrlError } from '@/types/repo';

/** Tamanho máximo aceito para o link colado pelo usuário. */
export const MAX_REPO_URL_LENGTH = 300;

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
  'api',
]);

const GITLAB_RESERVED = new Set([
  'explore',
  'dashboard',
  'users',
  'groups',
  'projects',
  'help',
  'admin',
  'api',
  'uploads',
  '-',
]);

/**
 * Hosts que servem arquivos crus, gists, downloads ou APIs — nunca a página de um repositório.
 * Links para eles podem apontar direto para scripts e são recusados.
 */
const FILE_SERVING_HOSTS = new Set([
  'raw.githubusercontent.com',
  'gist.github.com',
  'gist.githubusercontent.com',
  'objects.githubusercontent.com',
  'media.githubusercontent.com',
  'user-images.githubusercontent.com',
  'private-user-images.githubusercontent.com',
  'codeload.github.com',
  'api.github.com',
  'uploads.github.com',
]);

/** Esquemas que nunca representam um repositório e podem carregar código/execução. */
const DANGEROUS_SCHEME_REGEX =
  /^(?:javascript|vbscript|data|file|blob|about|chrome|ftp|ssh|git|ws|wss|mailto|tel|sms|intent|view-source):/i;

/** Caracteres de controle, invisíveis ou de reordenação bidirecional (Trojan Source). */
const CONTROL_OR_INVISIBLE_REGEX =
  /[\u0000-\u001F\u007F-\u009F\u200B-\u200F\u202A-\u202E\u2060-\u2064\u2066-\u2069\uFEFF]/;

/** Metacaracteres de shell / HTML / template que não fazem parte de um link de repositório. */
const SHELL_OR_MARKUP_CHARS_REGEX = /[\s<>"'`{}|\\^$;!*()[\]]/;

/** Travessia de diretório e codificações usadas para burlar a validação de caminho. */
const TRAVERSAL_OR_ENCODED_REGEX = /(?:^|[\/\\])\.\.(?:[\/\\]|$)|%(?:2e|2f|5c|00|0a|0d|25)/i;

/** Extensões de scripts, executáveis e instaladores. */
const SCRIPT_OR_BINARY_EXT_REGEX =
  /\.(?:sh|bash|zsh|fish|ps1|psm1|psd1|bat|cmd|vbs|vbe|js|mjs|cjs|ts|py|pyw|rb|pl|php|lua|exe|msi|dll|scr|com|jar|apk|appimage|deb|rpm|dmg|pkg|bin|run|command|reg|hta|wsf|lnk|gd|cs|luau)$/i;

const GITHUB_OWNER_REGEX = /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})$/;
const REPO_SEGMENT_REGEX = /^[A-Za-z0-9_][A-Za-z0-9._-]{0,99}$/;

const GITHUB_FILE_ROUTES = new Set(['blob', 'raw', 'archive', 'zipball', 'tarball']);
const GITLAB_FILE_ROUTES = new Set([
  'blob',
  'raw',
  'archive',
  'jobs',
  'artifacts',
  'package_files',
  'uploads',
  'snippets',
]);

function fail(errorCode: ParsedRepoUrlError['errorCode']): ParsedRepoUrlError {
  return { ok: false, errorCode };
}

function isSuspiciousRawInput(input: string): boolean {
  if (input.length > MAX_REPO_URL_LENGTH) return true;
  if (CONTROL_OR_INVISIBLE_REGEX.test(input)) return true;
  if (DANGEROUS_SCHEME_REGEX.test(input)) return true;
  if (TRAVERSAL_OR_ENCODED_REGEX.test(input)) return true;
  // O prefixo SSH "git@host:" é tratado separadamente; qualquer outro metacaractere é rejeitado.
  if (SHELL_OR_MARKUP_CHARS_REGEX.test(input)) return true;
  return false;
}

function pointsToFileDownload(parsed: URL): boolean {
  const query = parsed.search.toLowerCase();
  return /[?&](?:raw|download|inline)=/.test(query);
}

function hasScriptExtension(segments: string[]): boolean {
  return segments.some((seg) => SCRIPT_OR_BINARY_EXT_REGEX.test(seg));
}

export function parseRepoUrl(rawInput: string): ParsedRepoUrl | ParsedRepoUrlError {
  const trimmed = typeof rawInput === 'string' ? rawInput.trim() : '';
  if (!trimmed) {
    return fail('EMPTY_URL');
  }

  if (isSuspiciousRawInput(trimmed)) {
    return fail('SUSPICIOUS_INPUT');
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
    return fail('INVALID_URL');
  }

  // Credenciais embutidas (https://user:pass@host) e portas customizadas não fazem parte de um link legítimo.
  if (parsed.username || parsed.password || parsed.port) {
    return fail('SUSPICIOUS_INPUT');
  }

  let decodedPath: string;
  try {
    decodedPath = decodeURIComponent(parsed.pathname);
  } catch {
    return fail('SUSPICIOUS_INPUT');
  }
  if (CONTROL_OR_INVISIBLE_REGEX.test(decodedPath) || SHELL_OR_MARKUP_CHARS_REGEX.test(decodedPath)) {
    return fail('SUSPICIOUS_INPUT');
  }

  const host = parsed.hostname.toLowerCase().replace(/^www\./, '');
  const segments = decodedPath
    .split('/')
    .map((s) => s.trim())
    .filter(Boolean);

  if (FILE_SERVING_HOSTS.has(host)) {
    return fail('FILE_LINK_NOT_ALLOWED');
  }

  if (host === 'github.com') {
    if (segments.length < 2) {
      return fail('MISSING_REPO_PATH');
    }
    const owner = segments[0];
    const repo = segments[1].replace(/\.git$/i, '');

    if (!owner || !repo || GITHUB_RESERVED.has(owner.toLowerCase())) {
      return fail('MISSING_REPO_PATH');
    }
    if (!GITHUB_OWNER_REGEX.test(owner) || !REPO_SEGMENT_REGEX.test(repo) || /^\.+$/.test(repo)) {
      return fail('INVALID_URL');
    }

    const extraSegments = segments.slice(2);
    const route = (extraSegments[0] ?? '').toLowerCase();
    if (
      GITHUB_FILE_ROUTES.has(route) ||
      (route === 'releases' && extraSegments.some((s) => s.toLowerCase() === 'download')) ||
      hasScriptExtension(extraSegments) ||
      pointsToFileDownload(parsed)
    ) {
      return fail('FILE_LINK_NOT_ALLOWED');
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
    const routeSegments = dashIndex >= 0 ? segments.slice(dashIndex + 1) : [];

    if (cleanSegments.length < 2) {
      return fail('MISSING_REPO_PATH');
    }

    const owner = cleanSegments[0];
    const lastIndex = cleanSegments.length - 1;
    const repo = cleanSegments[lastIndex].replace(/\.git$/i, '');

    if (!owner || !repo || GITLAB_RESERVED.has(owner.toLowerCase())) {
      return fail('MISSING_REPO_PATH');
    }

    const namespaceSegments = [...cleanSegments.slice(0, lastIndex), repo];
    if (namespaceSegments.some((seg) => !REPO_SEGMENT_REGEX.test(seg) || /^\.+$/.test(seg))) {
      return fail('INVALID_URL');
    }

    const route = (routeSegments[0] ?? '').toLowerCase();
    const legacyFileRoute = cleanSegments
      .slice(2)
      .some((seg) => GITLAB_FILE_ROUTES.has(seg.toLowerCase()));
    if (
      GITLAB_FILE_ROUTES.has(route) ||
      (route === 'releases' && routeSegments.some((s) => s.toLowerCase() === 'downloads')) ||
      legacyFileRoute ||
      hasScriptExtension(routeSegments) ||
      pointsToFileDownload(parsed)
    ) {
      return fail('FILE_LINK_NOT_ALLOWED');
    }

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

  return fail('UNSUPPORTED_HOST');
}
