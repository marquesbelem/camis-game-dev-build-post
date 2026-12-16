import type { RepoImageItem, RepoPlatform } from '@/types/repo';
import {
  REMOVED_CODE_SENTINEL,
  keepCompleteSentencesWithinLimit,
  sanitizeItem,
  sanitizeProse,
  stripCodeAndActiveContent,
  unwrapSafeInlineCode,
} from '@/lib/security/content-safety';

export interface ReadmeImageContext {
  platform: RepoPlatform;
  namespacePath: string;
  branch: string;
  readmePath?: string;
}

export interface ParsedReadmeResult {
  cleanTitle: string;
  summaryParagraphs: string[];
  features: string[];
  sectionHeadings: string[];
  proseSample: string;
  detectedDemoUrl: string | null;
  images: RepoImageItem[];
  /** Blocos de código, comandos e trechos suspeitos descartados durante a leitura. */
  blockedSnippets: number;
}

const BOILERPLATE_PATTERNS = [
  /^git\s+clone\b/i,
  /^npm\s+(install|run|ci)\b/i,
  /^yarn\s+(install|dev|build)\b/i,
  /^pnpm\s+(install|dev|build)\b/i,
  /^table\s+of\s+contents$/i,
  /^sum[áa]rio$/i,
  /^índice$/i,
  /^indice$/i,
  /^license$/i,
  /^licen[çc]a$/i,
];

const FEATURE_SECTION_HINTS =
  /(feature|funcionalidade|recurso|highlight|what it does|o que faz|capabilit|diferencia|objetivo|about|sobre|overview|pilar|pillar|m[óo]dulo|module|entrega|deliverable|experi[êe]ncia|experience|como funciona|how it works|mec[âa]nica|mechanic|gameplay)/i;

const ARCHITECTURE_SECTION_HINTS =
  /(arquitetura|architecture|engenharia|engineering|tecnologia|tech\s*stack|under the hood|estrutura|structure|implementa|design|seguran[çc]a|security|performance)/i;

export const IGNORE_SECTION_HINTS =
  /(install|instala[çc][ãa]o|instalar|setup|configura[çc][ãa]o inicial|getting started|quick\s*start|como rodar|como executar|como clonar|clonar|clonando|\bclone\b|executar localmente|executar em desenvolvimento|rodar localmente|pr[ée]-?requisito|prerequisite|requirement|depend[êe]ncia|dependenc|usage|como usar|como utilizar|\buso\b|subm[óo]dulo|submodule|testes?\s*,?\s*lint|running tests|atalhos? de teclado|keyboard shortcuts|exemplos? de prompts?|license|licen[çc]a|contribut|autor|author|credit|acknowledg|changelog)/i;

const CLONE_OR_SUBMODULE_PROSE_REGEX =
  /\b(?:clonar|clonado|clonando|clonou|clone\s+(?:the|this|o|este|esse)\s+reposit[óo]rio|--recurse-submodules|--init\b|--recursive\b|git\s+submodule)\b/i;

const DANGLING_EXECUTION_LEADIN_REGEX =
  /\b(?:caso\s+j[áa]\s+tenha\s+clonado|if\s+you\s+(?:already\s+)?cloned\s+without)\b/i;

const EXECUTION_COLON_ITEM_REGEX =
  /\b(?:execute|rode|digite|insira|cole|run|type|paste|execute\s+the\s+following|run\s+the\s+following)\s*:\s*\)*\s*$/i;

const LOCAL_DEV_SERVER_REGEX =
  /\b(?:https?:\/\/)?(?:localhost|127\.0\.0\.1|0\.0\.0\.0):\d+\b|^(?:acesse|abra|navegue\s+para|open|visit|navigate\s+to)\s+(?:https?:\/\/)?localhost\b|\b(?:copie\s+o\s+arquivo\s+\.env|copy\s+\.env\.example|create\s+a\s+\.env\s+file|instale\s+as\s+depend[êe]ncias|install\s+(?:the\s+)?dependencies)\b/i;

const FOOTER_SIGNATURE_REGEX =
  /^(?:desenvolvido\s+por|developed\s+by|feito\s+com\s+❤️?\s+por|made\s+with\s+❤️?\s+by)\b/i;

export function isSetupOrInstructionProse(text: string, isListItem = false): boolean {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (!clean) return false;
  if (BOILERPLATE_PATTERNS.some((rx) => rx.test(clean))) return true;
  if (CLONE_OR_SUBMODULE_PROSE_REGEX.test(clean)) return true;
  if (DANGLING_EXECUTION_LEADIN_REGEX.test(clean)) return true;
  if (LOCAL_DEV_SERVER_REGEX.test(clean)) return true;
  if (FOOTER_SIGNATURE_REGEX.test(clean)) return true;
  if (!isListItem && /:\s*\)*\s*$/.test(clean)) return true;
  if (isListItem && EXECUTION_COLON_ITEM_REGEX.test(clean)) return true;
  return false;
}

const BADGE_URL_PATTERNS = [
  'shields.io',
  'badgen.net',
  'badge.fury.io',
  '/badge.svg',
  'actions/workflows/',
  'travis-ci',
  'circleci',
  'codecov.io',
  'coveralls.io',
  'sonarcloud.io',
  'buymeacoffee.com',
  'ko-fi.com',
  'contrib.rocks',
  'komarev.com',
  'skillicons.dev',
  'readme-typing-svg',
  'github-readme-stats',
  'star-history.com',
  'vercel.com/button',
  'netlify.com/img/deploy',
];

function stripInlineMarkdown(text: string): string {
  return text
    .replace(/!\[[^\]]*\]\([^)]*\)/g, '') // remove markdown images
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1') // keep anchor text
    .replace(/`([^`]+)`/g, (_m, inner: string) => {
      const unwrapped = unwrapSafeInlineCode(inner);
      return unwrapped !== null ? unwrapped : ` ${REMOVED_CODE_SENTINEL} `;
    }) // mantém termos técnicos e rótulos seguros; comandos/código inline viram marcador e são descartados
    .replace(/<(?!\/?dev\b)[^>]+>/gi, ' ') // strip HTML tags (preserva marca decorativa </dev>)
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/__([^_]+)__/g, '$1')
    .replace(/\*([^*]+)\*/g, '$1')
    .replace(/_([^_]+)_/g, '$1')
    .replace(/^\s*>\s*/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function humanizeRepoName(repoName: string): string {
  return repoName
    .replace(/[-_]+/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase())
    .trim();
}

function detectDemoUrlFromMarkdown(rawMarkdown: string): string | null {
  const urlMatches = rawMarkdown.match(/https?:\/\/[^\s)"'>]+/gi) ?? [];
  for (const rawUrl of urlMatches) {
    const clean = rawUrl.replace(/[.,;!?]+$/, '');
    const lower = clean.toLowerCase();
    if (
      lower.includes('github.com') ||
      lower.includes('githubusercontent.com') ||
      lower.includes('gitlab.com') ||
      lower.includes('shields.io') ||
      lower.includes('badge') ||
      lower.includes('localhost') ||
      lower.includes('127.0.0.1') ||
      lower.includes('linkedin.com') ||
      lower.includes('youtube.com') ||
      lower.includes('youtu.be') ||
      /\.(png|jpe?g|gif|svg|webp|pdf)$/i.test(lower)
    ) {
      continue;
    }
    if (
      lower.includes('vercel.app') ||
      lower.includes('netlify.app') ||
      lower.includes('itch.io') ||
      lower.includes('github.io') ||
      lower.includes('pages.dev') ||
      lower.includes('herokuapp.com') ||
      lower.includes('railway.app') ||
      lower.includes('render.com')
    ) {
      return clean;
    }
  }
  return null;
}

function isBadgeOrTrackerUrl(url: string): boolean {
  const lower = url.toLowerCase();
  return BADGE_URL_PATTERNS.some((pattern) => lower.includes(pattern));
}

function encodeRepoPathSegments(filePath: string): string {
  return filePath
    .split('/')
    .filter(Boolean)
    .map((seg) => encodeURIComponent(seg))
    .join('/');
}

function resolveRelativeRepoPath(rawPath: string, readmePath?: string): string {
  const cleaned = rawPath.split('#')[0].split('?')[0].trim();
  const baseDirParts =
    readmePath && readmePath.includes('/')
      ? readmePath.split('/').slice(0, -1).filter(Boolean)
      : [];

  const combinedParts = cleaned.startsWith('/')
    ? cleaned.slice(1).split('/')
    : [...baseDirParts, ...cleaned.split('/')];

  const stack: string[] = [];
  for (const part of combinedParts) {
    if (!part || part === '.') continue;
    if (part === '..') {
      stack.pop();
    } else {
      stack.push(part);
    }
  }

  return stack.join('/');
}

function resolveReadmeImageUrl(rawSrc: string, context?: ReadmeImageContext): string | null {
  let src = rawSrc.trim().replace(/^<|>$/g, '');
  if (!src || src.startsWith('data:') || src.startsWith('#')) {
    return null;
  }

  // Converte links github.com/{owner}/{repo}/blob/{branch}/{path} -> raw.githubusercontent.com
  const ghBlobMatch = src.match(
    /^https?:\/\/github\.com\/([^/]+)\/([^/]+)\/(?:blob|raw)\/([^/]+)\/(.+)$/i
  );
  if (ghBlobMatch) {
    const [, owner, repo, branch, rest] = ghBlobMatch;
    const cleanRest = rest.replace(/\?raw=true$/i, '');
    src = `https://raw.githubusercontent.com/${owner}/${repo}/${branch}/${cleanRest}`;
  }

  // Converte links gitlab.com/{namespace}/-/blob/{branch}/{path} -> /-/raw/
  const glBlobMatch = src.match(
    /^https?:\/\/gitlab\.com\/(.+?)\/-\/blob\/([^/]+)\/(.+)$/i
  );
  if (glBlobMatch) {
    const [, ns, branch, rest] = glBlobMatch;
    src = `https://gitlab.com/${ns}/-/raw/${branch}/${rest}`;
  }

  if (/^https?:\/\//i.test(src)) {
    const httpsUrl = src.replace(/^http:\/\//i, 'https://');
    if (isBadgeOrTrackerUrl(httpsUrl)) return null;
    return httpsUrl;
  }

  // Caminho relativo: precisa do contexto do repositório
  if (!context) return null;

  const resolvedPath = resolveRelativeRepoPath(src, context.readmePath);
  if (!resolvedPath) return null;

  const encodedPath = encodeRepoPathSegments(resolvedPath);
  const encodedBranch = encodeURIComponent(context.branch);

  const finalUrl =
    context.platform === 'github'
      ? `https://raw.githubusercontent.com/${context.namespacePath}/${encodedBranch}/${encodedPath}`
      : `https://gitlab.com/${context.namespacePath}/-/raw/${encodedBranch}/${encodedPath}`;

  if (isBadgeOrTrackerUrl(finalUrl)) return null;
  return finalUrl;
}

function extractReadmeImages(
  rawMarkdown: string,
  repoName: string,
  context?: ReadmeImageContext
): RepoImageItem[] {
  const withoutCodeBlocks = stripCodeAndActiveContent(rawMarkdown).text;
  const results: RepoImageItem[] = [];
  const seenUrls = new Set<string>();

  const pushCandidate = (rawSrc: string, rawAlt: string) => {
    if (results.length >= 8) return;
    const resolved = resolveReadmeImageUrl(rawSrc, context);
    if (!resolved || seenUrls.has(resolved)) return;
    seenUrls.add(resolved);
    results.push({
      url: resolved,
      alt: stripInlineMarkdown(rawAlt) || humanizeRepoName(repoName),
    });
  };

  // 1. Imagens Markdown: ![alt](url "opcional")
  const mdImgRegex = /!\[([^\]]*)\]\(([^)\s]+)(?:\s+["'][^"']*["'])?\)/g;
  for (const match of withoutCodeBlocks.matchAll(mdImgRegex)) {
    pushCandidate(match[2], match[1]);
  }

  // 2. Tags HTML: <img ... src="..." ...>
  const htmlImgRegex = /<img\s+([^>]*?)>/gi;
  for (const match of withoutCodeBlocks.matchAll(htmlImgRegex)) {
    const attrs = match[1];
    const srcMatch = attrs.match(/\bsrc\s*=\s*["']([^"']+)["']/i);
    if (!srcMatch) continue;

    // Ignora ícones minúsculos explícitos (< 48px)
    const widthMatch = attrs.match(/\bwidth\s*=\s*["']?(\d+)(?:px)?["']?/i);
    const heightMatch = attrs.match(/\bheight\s*=\s*["']?(\d+)(?:px)?["']?/i);
    if (
      (widthMatch && Number(widthMatch[1]) < 48) ||
      (heightMatch && Number(heightMatch[1]) < 48)
    ) {
      continue;
    }

    const altMatch = attrs.match(/\balt\s*=\s*["']([^"']*)["']/i);
    pushCandidate(srcMatch[1], altMatch ? altMatch[1] : '');
  }

  return results;
}

export function parseReadmeContent(
  rawMarkdown: string,
  repoName: string,
  imageContext?: ReadmeImageContext
): ParsedReadmeResult {
  if (!rawMarkdown || !rawMarkdown.trim()) {
    return {
      cleanTitle: humanizeRepoName(repoName),
      summaryParagraphs: [],
      features: [],
      sectionHeadings: [],
      proseSample: '',
      detectedDemoUrl: null,
      images: [],
      blockedSnippets: 0,
    };
  }

  const detectedDemoUrl = detectDemoUrlFromMarkdown(rawMarkdown);
  const images = extractReadmeImages(rawMarkdown, repoName, imageContext);

  // Remove blocos de código, HTML ativo e comentários antes da leitura linha a linha.
  // Nada disso é executado; apenas é descartado para nunca chegar ao conteúdo do post.
  const stripped = stripCodeAndActiveContent(rawMarkdown);
  let blockedSnippets = stripped.removedBlocks;
  const lines = stripped.text.split(/\r?\n/);

  let cleanTitle = '';
  const summaryParagraphs: string[] = [];
  const preferredFeatures: string[] = [];
  const architectureFeatures: string[] = [];
  const fallbackFeatures: string[] = [];
  const sectionHeadings: string[] = [];
  const proseChunks: string[] = [];
  let proseLength = 0;

  const pushProse = (text: string) => {
    if (!text || proseLength >= 4000) return;
    const remaining = 4000 - proseLength;
    const snippet = text.length > remaining ? text.slice(0, remaining) : text;
    proseChunks.push(snippet);
    proseLength += snippet.length + 1;
  };

  const headingStack: Array<{ level: number; text: string }> = [];
  let paragraphBuffer: string[] = [];
  let pendingFeatureGroup: string | null = null;

  const inIgnoredSection = () =>
    headingStack.some((h) => IGNORE_SECTION_HINTS.test(h.text));
  const inFeatureSection = () =>
    !inIgnoredSection() && headingStack.some((h) => FEATURE_SECTION_HINTS.test(h.text));
  const inArchitectureSection = () =>
    !inIgnoredSection() && headingStack.some((h) => ARCHITECTURE_SECTION_HINTS.test(h.text));

  const pushHeading = (level: number, rawTitle: string) => {
    const rawHeadingText = stripInlineMarkdown(rawTitle);
    const safeHeading = sanitizeItem(rawHeadingText, 120);
    if (rawHeadingText && !safeHeading.text) blockedSnippets += 1;
    const headingText = safeHeading.text ?? '';

    while (headingStack.length > 0 && headingStack[headingStack.length - 1].level >= level) {
      headingStack.pop();
    }

    if (level === 1 && !cleanTitle && headingText) {
      cleanTitle = headingText;
    } else if (level >= 2) {
      const effectiveHeading = headingText || rawHeadingText;
      if (effectiveHeading) {
        headingStack.push({ level, text: effectiveHeading });
      }
      if (
        headingText &&
        headingText.length <= 80 &&
        !inIgnoredSection() &&
        !isSetupOrInstructionProse(headingText) &&
        sectionHeadings.length < 8 &&
        !sectionHeadings.includes(headingText)
      ) {
        sectionHeadings.push(headingText);
        pushProse(headingText);
      }
    }
  };

  const flushParagraph = () => {
    if (paragraphBuffer.length === 0) return;
    const cleanedLines = paragraphBuffer.map((line) => line.replace(/^\s*>\s*/, ''));
    const joined = stripInlineMarkdown(cleanedLines.join(' '));
    paragraphBuffer = [];

    if (joined.length < 28) return;
    if (/^[-=*_]{3,}$/.test(joined)) return;
    if (inIgnoredSection() || isSetupOrInstructionProse(joined)) return;

    const safe = sanitizeProse(joined);
    blockedSnippets += safe.removed;
    if (!safe.text || safe.text.length < 28) return;
    if (isSetupOrInstructionProse(safe.text)) return;

    pushProse(safe.text);
    if (summaryParagraphs.length < 6) {
      summaryParagraphs.push(safe.text);
    }
  };

  let previousLineBlank = true;
  let inIndentedCodeBlock = false;
  let inListContext = false;

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();

    if (!trimmed) {
      flushParagraph();
      pendingFeatureGroup = null;
      previousLineBlank = true;
      continue;
    }

    // Bloco de código indentado (4 espaços/tab após linha em branco, fora de listas): descartado.
    if (/^(?: {4,}|\t)/.test(rawLine) && (inIndentedCodeBlock || (previousLineBlank && !inListContext))) {
      if (!inIndentedCodeBlock) {
        flushParagraph();
        blockedSnippets += 1;
      }
      inIndentedCodeBlock = true;
      previousLineBlank = false;
      continue;
    }
    inIndentedCodeBlock = false;
    previousLineBlank = false;

    // Skip pure badge lines or HTML comments
    if (
      trimmed.startsWith('<!--') ||
      trimmed.startsWith('[![') ||
      /^!\[[^\]]*\]\([^)]*\)$/.test(trimmed)
    ) {
      continue;
    }

    // Skip Markdown table rows and separators
    if (
      (trimmed.startsWith('|') && trimmed.endsWith('|')) ||
      /^\|?\s*:?-{3,}:?\s*(?:\|\s*:?-{3,}:?\s*)+\|?$/.test(trimmed)
    ) {
      flushParagraph();
      inListContext = false;
      pendingFeatureGroup = null;
      continue;
    }

    // HTML headings (<h1>..<h4>)
    const htmlHeadingMatch = trimmed.match(/^<h([1-4])\b[^>]*>([\s\S]*?)<\/h\1>$/i);
    if (htmlHeadingMatch) {
      flushParagraph();
      inListContext = false;
      pendingFeatureGroup = null;
      pushHeading(Number(htmlHeadingMatch[1]), htmlHeadingMatch[2]);
      continue;
    }

    // HTML-wrapped lines: skip pure tags without prose; keep lines with real text (e.g., <p align="center">...</p>)
    if (/^<\/?[a-z][^>]*>/i.test(trimmed)) {
      const strippedHtmlText = stripInlineMarkdown(trimmed);
      if (!strippedHtmlText) {
        if (/^<\/?(?:p|div|center|br|hr|table|tr|td|th|ul|ol|li|section|header|footer|blockquote|details|summary)\b/i.test(trimmed)) {
          flushParagraph();
          inListContext = false;
          pendingFeatureGroup = null;
        }
        continue;
      }
      if (/^<(?:p|div|center|blockquote)\b/i.test(trimmed)) {
        flushParagraph();
        inListContext = false;
        pendingFeatureGroup = null;
      }
      paragraphBuffer.push(trimmed);
      if (/<\/(?:p|div|center|blockquote)>\s*$/i.test(trimmed)) {
        flushParagraph();
      }
      continue;
    }

    // Headings
    const headingMatch = trimmed.match(/^(#{1,4})\s+(.+)$/);
    if (headingMatch) {
      flushParagraph();
      inListContext = false;
      pendingFeatureGroup = null;
      pushHeading(headingMatch[1].length, headingMatch[2]);
      continue;
    }

    // Bullet / numbered list items
    const listMatch = trimmed.match(/^(?:[-*+•]|\d+[.)])\s+(.+)$/);
    if (listMatch) {
      flushParagraph();
      inListContext = true;
      const indent = rawLine.match(/^[ \t]*/)?.[0].replace(/\t/g, '  ').length ?? 0;
      const strippedItem = stripInlineMarkdown(listMatch[1]);
      const safeItem = sanitizeItem(strippedItem, 1200);
      if (strippedItem && !safeItem.text) {
        blockedSnippets += 1;
        continue;
      }
      const cleanItem = safeItem.text ?? '';
      if (
        cleanItem.length >= 10 &&
        cleanItem.length <= 1200 &&
        !inIgnoredSection() &&
        !isSetupOrInstructionProse(cleanItem, true)
      ) {
        if (indent <= 1 && cleanItem.endsWith(':') && cleanItem.length <= 75) {
          pendingFeatureGroup = cleanItem.replace(/:+\s*$/, '').trim();
          pushProse(cleanItem);
          continue;
        }

        if (indent <= 1) {
          pendingFeatureGroup = null;
        }

        const contextualItem =
          indent >= 2 && pendingFeatureGroup && !cleanItem.includes(':')
            ? keepCompleteSentencesWithinLimit(`${pendingFeatureGroup}: ${cleanItem}`, 1200)
            : cleanItem;

        pushProse(contextualItem);
        if (inFeatureSection()) {
          if (preferredFeatures.length < 12 && !preferredFeatures.includes(contextualItem)) {
            preferredFeatures.push(contextualItem);
          }
        } else if (inArchitectureSection()) {
          if (architectureFeatures.length < 12 && !architectureFeatures.includes(contextualItem)) {
            architectureFeatures.push(contextualItem);
          }
        } else if (fallbackFeatures.length < 12 && !fallbackFeatures.includes(contextualItem)) {
          fallbackFeatures.push(contextualItem);
        }
      }
      continue;
    }

    // Regular text line
    if (!/^(?: {2,}|\t)/.test(rawLine)) {
      inListContext = false;
      pendingFeatureGroup = null;
    }
    paragraphBuffer.push(trimmed);
  }

  flushParagraph();

  const features = [...preferredFeatures];
  for (const item of [...architectureFeatures, ...fallbackFeatures]) {
    if (features.length >= 12) break;
    if (!features.includes(item)) {
      features.push(item);
    }
  }

  return {
    cleanTitle: cleanTitle || humanizeRepoName(repoName),
    summaryParagraphs,
    features,
    sectionHeadings,
    proseSample: proseChunks.join('\n').trim(),
    detectedDemoUrl,
    images,
    blockedSnippets,
  };
}

export function extractManifestDescription(inputs: {
  packageJsonRaw?: string | null;
  pyprojectRaw?: string | null;
  cargoTomlRaw?: string | null;
}): string | null {
  if (inputs.packageJsonRaw) {
    try {
      const pkg = JSON.parse(inputs.packageJsonRaw) as { description?: unknown };
      if (typeof pkg.description === 'string' && pkg.description.trim().length >= 8) {
        const safe = sanitizeProse(pkg.description.trim(), 400).text;
        if (safe && safe.length >= 8) return safe;
      }
    } catch {
      // ignore invalid JSON
    }
  }

  for (const tomlRaw of [inputs.pyprojectRaw, inputs.cargoTomlRaw]) {
    if (!tomlRaw) continue;
    const match = tomlRaw.match(/^\s*description\s*=\s*["']([^"'\n]+)["']/m);
    if (match && match[1].trim().length >= 8) {
      const safe = sanitizeProse(match[1].trim(), 400).text;
      if (safe && safe.length >= 8) return safe;
    }
  }

  return null;
}

const EXCLUDED_DOC_PATH_REGEX =
  /(?:^|\/)(node_modules|\.github|vendor|dist|build|out|\.next)\/|^(?:LICENSE|COPYING|CODE_OF_CONDUCT|SECURITY|SUPPORT|FUNDING)/i;

const SUPPLEMENTARY_DOC_PRIORITY: RegExp[] = [
  /^readme\.[a-z0-9-]+\.(md|txt)$/i,
  /^(architecture|overview|design|specs?|roadmap)\.(md|txt)$/i,
  /^docs\/[^/]+\.(md|txt)$/i,
  /^(contributing|changelog)\.(md|txt)$/i,
];

export function selectSupplementaryDocPaths(
  treePaths: string[],
  primaryReadmePath?: string
): string[] {
  const primaryLower = (primaryReadmePath ?? '').toLowerCase();
  const candidates = treePaths.filter((rawPath) => {
    const lower = rawPath.toLowerCase();
    if (!lower.endsWith('.md') && !lower.endsWith('.txt')) return false;
    if (lower === primaryLower) return false;
    const fileName = lower.split('/').pop() ?? lower;
    if (EXCLUDED_DOC_PATH_REGEX.test(lower) || EXCLUDED_DOC_PATH_REGEX.test(fileName)) {
      return false;
    }
    return SUPPLEMENTARY_DOC_PRIORITY.some((rx) => rx.test(lower));
  });

  candidates.sort((a, b) => {
    const aLower = a.toLowerCase();
    const bLower = b.toLowerCase();
    const aPrio = SUPPLEMENTARY_DOC_PRIORITY.findIndex((rx) => rx.test(aLower));
    const bPrio = SUPPLEMENTARY_DOC_PRIORITY.findIndex((rx) => rx.test(bLower));
    if (aPrio !== bPrio) return aPrio - bPrio;
    return a.length - b.length;
  });

  return candidates.slice(0, 4);
}
