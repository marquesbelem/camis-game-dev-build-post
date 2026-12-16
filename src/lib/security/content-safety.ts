/**
 * Camada de segurança de conteúdo (determinística, sem LLM).
 *
 * O RepoPost NUNCA executa nada do que lê nos repositórios: apenas baixa texto via HTTP e o
 * transforma com parsers puros. Este módulo garante, além disso, que comandos de terminal,
 * trechos de código, scripts e tentativas de prompt injection encontrados em README, documentos,
 * descrições ou commits jamais sejam copiados para o conteúdo das publicações.
 */

/** Marcador interno inserido no lugar de código removido; qualquer frase que o contenha é descartada. */
export const REMOVED_CODE_SENTINEL = '⟦codigo-removido⟧';

/** Caracteres de controle, invisíveis e de reordenação bidirecional (preserva o ZWJ \u200D dos emojis). */
const INVISIBLE_OR_CONTROL_REGEX =
  /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F-\u009F\u200B\u200C\u200E\u200F\u202A-\u202E\u2060-\u2064\u2066-\u2069\uFEFF]/g;

/** Mesma classe sem a flag global, para testes sem estado (`lastIndex`). */
const INVISIBLE_OR_CONTROL_TEST_REGEX = new RegExp(INVISIBLE_OR_CONTROL_REGEX.source);

export function normalizeText(text: string): string {
  return (text ?? '').replace(INVISIBLE_OR_CONTROL_REGEX, '').replace(/\s+/g, ' ').trim();
}

// ---------------------------------------------------------------------------
// Prompt injection
// ---------------------------------------------------------------------------

const PROMPT_INJECTION_PATTERNS: RegExp[] = [
  /\b(?:ignore|disregard|forget|override|bypass|skip)\b[^.\n]{0,40}\b(?:previous|prior|above|earlier|all|any|the|these|your)\b[^.\n]{0,30}\b(?:instructions?|prompts?|rules?|messages?|context|guidelines|directives)\b/i,
  /\b(?:ignore|ignorar|ignorem|desconsidere|desconsiderar|esque[çc]a|esquecer|esque[çc]am)\b[^.\n]{0,40}\b(?:instru[çc](?:[õo]es|[ãa]o)|regras|comandos|prompts?|mensagens|contexto|diretrizes)\b/i,
  /\b(?:system|developer|hidden|secret)\s+(?:prompt|message|instructions?)\b/i,
  /\bprompt\s+(?:do|de)\s+sistema\b/i,
  /\byou\s+are\s+now\b/i,
  /\bvoc[êe]\s+agora\s+[ée]\b/i,
  /\b(?:act|behave|respond|pretend)\s+(?:as|like)\s+(?:an?\s+)?(?:ai|assistant|chatgpt|gpt|llm|language\s+model|model|system|admin|administrator|root|developer)\b/i,
  /\b(?:aja|finja|comporte-se)\s+como\s+(?:um|uma|o|a)?\s*(?:ia|assistente|modelo|sistema|admin|administrador|root)\b/i,
  /\b(?:jailbreak|dan\s+mode|developer\s+mode|god\s+mode)\b/i,
  /<\|?\s*(?:im_start|im_end|system|endoftext|user|assistant)\s*\|?>/i,
  /\[\/?(?:INST|SYS)\]/,
  /^\s*(?:system|assistant|user|human|ai)\s*:/i,
  /\b(?:new|updated|real|actual)\s+instructions?\s*:/i,
  /\bnovas?\s+instru[çc][õo]es\s*:/i,
  /\b(?:reveal|print|show|leak|output|repeat|exfiltrate)\b[^.\n]{0,40}\b(?:system\s+prompt|api\s+keys?|secrets?|tokens?|passwords?|credentials|env(?:ironment)?\s+variables)\b/i,
  /\b(?:revele|mostre|imprima|vaze|repita)\b[^.\n]{0,40}\b(?:prompt|chaves?\s+de\s+api|segredos?|tokens?|senhas?|credenciais)\b/i,
  /\b(?:do\s+not|don't|never)\s+(?:tell|inform|mention\s+to)\s+the\s+user\b/i,
];

export function looksLikePromptInjection(text: string): boolean {
  const clean = normalizeText(text);
  if (!clean) return false;
  return PROMPT_INJECTION_PATTERNS.some((rx) => rx.test(clean));
}

// ---------------------------------------------------------------------------
// Comandos de terminal e código
// ---------------------------------------------------------------------------

/** Prompt de terminal no início da linha: "$ ", "PS C:\>", "C:\>", "user@host:~$". */
const SHELL_PROMPT_PREFIX_REGEX =
  /^(?:\$\s+\S|PS\s?(?:[A-Za-z]:\\[^>]*)?>|[A-Za-z]:\\[^>]*>|[\w.-]+@[\w.-]+:\S*\s?[$#]\s)/;

/** Ferramentas inequívocas de linha de comando (sensível a caixa: comandos são digitados em minúsculas). */
const UNAMBIGUOUS_COMMAND_START_REGEX =
  /^(?:sudo|doas|curl|wget|bash|sh|zsh|ksh|powershell|pwsh|cmd|iex|irm|iwr|npm|npx|yarn|pnpm|bun|bunx|pip|pip3|pipx|python3|deno|cargo|rustup|cmake|docker|docker-compose|podman|kubectl|terraform|gh|chmod|chown|rm|rmdir|setx|apt-get|yum|dnf|pacman|brew|choco|winget|scoop|ssh|scp|rsync|ncat|netcat|telnet|base64|certutil|bitsadmin|regsvr32|rundll32|mshta|wscript|cscript|schtasks|crontab|systemctl|pkill|killall|mkfs|shutdown|reboot|javac|dotnet|mvn|gradle|gradlew|composer|perl|wsl|vercel|netlify|heroku|flutter|unzip|7z)(?:\.exe)?(?=\s|$)/;

/** Verbos que também são palavras comuns: só contam como comando quando seguidos de argumento típico de terminal. */
const AMBIGUOUS_COMMAND_START_REGEX =
  /^(?:make|go|git|cd|ls|dir|cat|echo|printf|export|source|eval|exec|del|mv|cp|apt|apk|kill|dd|su|java|ruby|gem|bundle|lua|mkdir|touch|node|py|python|php|helm|reg|firebase|supabase|expo|start|open|code|tar|set)\s+(?:-{1,2}[A-Za-z]|\.{1,2}\/|~\/|\/|\$|['"]|[\w.-]+[\/\\]|[\w.-]+\.(?:sh|bash|ps1|py|js|mjs|cjs|ts|rb|bat|cmd|exe|json|toml|ya?ml|env|txt|cfg|ini|lock)\b|[A-Z_]{2,}=)/;

const CODE_DECLARATION_PATTERNS: RegExp[] = [
  /^(?:const|let|var)\s+[\w$]+\s*[:=]/,
  /^(?:export\s+)?(?:default\s+)?(?:async\s+)?function\s*[\w$]*\s*\(/,
  /^def\s+\w+\s*\(/,
  /^class\s+\w+[\w\s<>,]*[:{(]/,
  /^import\s+(?:[\w*{},\s]+\s+from\s+)?['"]/,
  /^from\s+[\w.]+\s+import\s+/,
  /^import\s+[\w.]+\s*;?$/,
  /^#\s*(?:include|define|pragma|!)/,
  /^(?:public|private|protected|internal)\s+(?:(?:static|final|abstract|override|async|readonly|sealed|virtual)\s+)*(?:void|class|interface|int|string|bool|float|double|var|function|fun|def)\b/i,
  /^(?:fn|func)\s+\w+\s*\(/,
  /^using\s+[\w.]+\s*;/,
  /^package\s+[\w.]+\s*;?$/,
  /^<\?php/i,
  /=>\s*[{(]/,
  /\)\s*\{\s*$/,
];

/** Padrões perigosos em qualquer posição do texto (download+execução, ofuscação, injeções clássicas). */
const DANGEROUS_PATTERNS: RegExp[] = [
  // Instalação / execução de pacotes e repositórios no meio da frase
  /\b(?:npm|pnpm|yarn|bun)\s+(?:i|install|add|ci|run|exec|dlx|create|init|global\s+add|link|publish)\b/i,
  /\bnpx\s+\S/i,
  /\b(?:pip3?|pipx|uv|poetry|conda)\s+(?:install|run|add|exec)\b/i,
  /\b(?:cargo|go)\s+(?:install|run|get|build|mod)\b/i,
  /\b(?:brew|apt(?:-get)?|yum|dnf|choco|winget|scoop|gem|composer|dotnet\s+tool)\s+(?:install|add|require|upgrade)\b/i,
  /\bgit\s+(?:clone|pull|push|checkout|reset|config|remote|submodule|fetch|init|apply|am)\b/i,
  /\bdocker(?:-compose)?\s+(?:run|exec|build|pull|compose|up|push|cp)\b/i,
  /\b(?:python3?|node|deno|ruby|perl|php|bash|sh|zsh|pwsh|powershell)\s+(?:-[a-z]+\s+)?[\w./\\-]+\.(?:py|js|mjs|cjs|ts|rb|pl|php|sh|ps1)\b/i,
  /\bpython3?\s+-m\s+\w/i,
  // Download e execução encadeados
  /\|\s*(?:sudo\s+)?(?:ba|z|da|k|fi)?sh\b/i,
  /\|\s*(?:iex|invoke-expression|python3?|node|perl|ruby|php)\b/i,
  /\b(?:curl|wget|iwr|irm|invoke-webrequest|invoke-restmethod|start-bitstransfer)\b[^\n]{0,200}(?:https?:\/\/|-o\b|-O\b|--output)/i,
  /\$\([^)]*\)/,
  /\$\{[^}]*\}/,
  /\{\{[^}]*\}\}/,
  /&&|\|\|/,
  /;\s*(?:rm|curl|wget|bash|sh|cat|nc|python3?|node|powershell|pwsh|iex|chmod|sudo)\b/i,
  /(?:^|\s)(?:sudo|doas)\s+\S/i,
  // Comandos destrutivos / de sistema
  /\brm\s+-[a-z]*[rf]/i,
  /:\(\)\s*\{\s*:\s*\|\s*:\s*&\s*\}\s*;\s*:/,
  /\bmkfs(?:\.\w+)?\b|\bdd\s+if=|\bformat\s+[a-z]:/i,
  /\bchmod\s+(?:[+-][rwxs]+|[0-7]{3,4})\b|\bchown\s+\S+/i,
  />\s*\/dev\/(?:null|tcp|udp|sd[a-z])|\/dev\/tcp\//i,
  /\b(?:nc|ncat|netcat)\s+-[a-z]*e\b/i,
  // PowerShell / Windows LOLBins
  /\b(?:powershell|pwsh)(?:\.exe)?\s+-(?:e|en|enc|encodedcommand|c|command|nop|noprofile|w|windowstyle|ep|executionpolicy|file)\b/i,
  /\b(?:invoke-expression|iex)\s*[($'"]/i,
  /\bset-executionpolicy\b|\bstart-process\b|\bnew-object\s+(?:system\.)?net\.webclient\b/i,
  /\b(?:frombase64string|downloadstring|downloadfile|downloaddata)\b/i,
  /\b(?:certutil|bitsadmin)\b[^\n]*(?:-urlcache|-decode|\/transfer)/i,
  /\b(?:mshta|rundll32|regsvr32|wscript|cscript|cmd\.exe\s+\/c)\b/i,
  // Injeção de HTML/JS e esquemas perigosos
  /<\s*\/?\s*(?:script|iframe|object|embed|svg|img|link|meta|style|form|input|base)\b/i,
  /\bon(?:error|load|click|mouseover|focus|submit)\s*=/i,
  /\b(?:javascript|vbscript)\s*:/i,
  /\bdata:[a-z]+\/[a-z0-9.+-]+[;,]/i,
  /\bfile:\/\//i,
  /\b(?:eval|exec|execSync|spawn|spawnSync|system|popen|passthru|shell_exec|proc_open|setTimeout|setInterval)\s*\(/,
  /\b(?:os\.system|subprocess\.|child_process|Runtime\.getRuntime|ProcessBuilder|__import__|Process\.Start)\b/,
  /\b(?:require|import)\s*\(\s*['"]/,
  /\bnew\s+Function\s*\(/,
  /\b(?:document\.cookie|document\.write|localStorage\.|sessionStorage\.|window\.location)\b/,
  // Caminhos de sistema e scripts executáveis
  /(?:^|\s)(?:\.{1,2}\/|~\/|\/usr\/|\/bin\/|\/sbin\/|\/etc\/|\/tmp\/|\/var\/|%TEMP%|%APPDATA%|%USERPROFILE%|C:\\Windows)/i,
  /\b[\w-]+\.(?:sh|bash|zsh|ps1|psm1|bat|cmd|vbs|vbe|wsf|hta|scr|exe|msi|dll|apk|appimage|command)\b/i,
  // Blobs ofuscados (base64/hex longos)
  /[A-Za-z0-9+/]{80,}={0,2}/,
  /(?:\\x[0-9a-f]{2}){6,}/i,
  // SQL injection clássico
  /\b(?:DROP\s+(?:TABLE|DATABASE)|DELETE\s+FROM|INSERT\s+INTO|UNION\s+(?:ALL\s+)?SELECT|TRUNCATE\s+TABLE|ALTER\s+TABLE)\b/,
  /'\s*or\s+'?1'?\s*=\s*'?1/i,
];

const CODE_SYMBOLS_REGEX = /[{}[\];=<>|&$`\\]/g;

function hasHighCodeSymbolDensity(text: string): boolean {
  if (text.length < 12) return false;
  const symbols = (text.match(CODE_SYMBOLS_REGEX) ?? []).length;
  return symbols >= 4 && symbols / text.length >= 0.06;
}

export function looksLikeCommandOrCode(text: string): boolean {
  const clean = normalizeText(text);
  if (!clean) return false;
  if (clean.includes(REMOVED_CODE_SENTINEL)) return true;
  if (SHELL_PROMPT_PREFIX_REGEX.test(clean)) return true;
  if (UNAMBIGUOUS_COMMAND_START_REGEX.test(clean)) return true;
  if (AMBIGUOUS_COMMAND_START_REGEX.test(clean)) return true;
  if (CODE_DECLARATION_PATTERNS.some((rx) => rx.test(clean))) return true;
  if (DANGEROUS_PATTERNS.some((rx) => rx.test(clean))) return true;
  if (hasHighCodeSymbolDensity(clean)) return true;
  return false;
}

export function isUnsafeForPost(text: string): boolean {
  return looksLikePromptInjection(text) || looksLikeCommandOrCode(text);
}

const ABBREVIATION_END_REGEX = /\b(?:ex|e\.g|i\.e|etc|vs|dr|sr|sra|no|fig|cap|p|v\d+)\.$/i;

export function splitSentencesPreservingAbbreviations(text: string): string[] {
  const rawParts = text.split(/(?<=[.!?][)"'”’\]]*)\s+/);
  const merged: string[] = [];
  for (const part of rawParts) {
    const trimmed = part.trim();
    if (!trimmed) continue;
    if (merged.length > 0 && ABBREVIATION_END_REGEX.test(merged[merged.length - 1])) {
      merged[merged.length - 1] = `${merged[merged.length - 1]} ${trimmed}`;
    } else {
      merged.push(trimmed);
    }
  }
  return merged;
}

const DANGLING_CONNECTOR_WORD_REGEX =
  /\s+\b(?:e|ou|com|sem|de|do|da|dos|das|em|no|na|nos|nas|para|por|que|um|uma|o|a|os|as|and|or|with|without|of|in|on|for|to|from|by|the|a|an|that)$/i;

export function ensureCompleteSentence(text: string): string {
  let clean = text.replace(/\s+/g, ' ').trim();
  if (!clean) return '';

  const hadEllipsis = /(?:\.{2,}|…)+\s*$/.test(clean);
  if (hadEllipsis) {
    clean = clean.replace(/(?:\.{2,}|…)+\s*$/, '').trim();
    clean = clean.replace(/[,;:\-–—]+\s*$/, '').trim();
    clean = clean.replace(DANGLING_CONNECTOR_WORD_REGEX, '').trim();
  }

  clean = clean.replace(/[,;:\-–—]+\s*$/, '').trim();
  if (!clean) return '';
  if (!/[.!?][)"'”’\]]*$/.test(clean)) {
    clean = `${clean}.`;
  }
  return clean;
}

export function keepCompleteSentencesWithinLimit(text: string, maxLen: number): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (clean.length <= maxLen) return clean;
  if (maxLen <= 1) return clean.slice(0, Math.max(0, maxLen));

  const sentences = splitSentencesPreservingAbbreviations(clean);
  let acc = '';
  for (const sentence of sentences) {
    const candidate = acc ? `${acc} ${sentence}` : sentence;
    if (candidate.length <= maxLen) {
      acc = candidate;
    } else {
      break;
    }
  }

  if (acc.length >= 15) {
    return acc;
  }

  const sliced = clean.slice(0, maxLen - 1);
  const lastSpace = sliced.lastIndexOf(' ');
  const cut = (lastSpace > Math.floor(maxLen * 0.4) ? sliced.slice(0, lastSpace) : sliced)
    .replace(/[,;:\-–—\s]+$/, '')
    .replace(DANGLING_CONNECTOR_WORD_REGEX, '')
    .trim();
  const base = cut || sliced.trim();
  return /[.!?]$/.test(base) ? base : `${base}.`;
}

export function truncateGracefully(text: string, maxLen: number): string {
  return keepCompleteSentencesWithinLimit(text, maxLen);
}

// ---------------------------------------------------------------------------
// Código inline e blocos de código em Markdown/HTML
// ---------------------------------------------------------------------------

/**
 * Um trecho de código inline só é mantido no texto quando não contém comandos, código executável,
 * prompt injection ou tags HTML ativas. Termos técnicos e rótulos curtos (ex.: `Next.js`,
 * `Técnico & Formal`, `Alt + 1`, `--accent`, `/cami-init`, `</dev>`) são preservados como texto.
 */
export function unwrapSafeInlineCode(inner: string): string | null {
  const token = normalizeText(inner);
  if (!token) return '';
  if (token.length > 85) return null;
  if (looksLikePromptInjection(token) || looksLikeCommandOrCode(token)) return null;
  if (/[{}[\];$\\`]/.test(token) || token.includes('&&') || token.includes('||')) {
    return null;
  }
  if (/<[A-Za-z!/]/.test(token) && !/^<\/?dev>$/i.test(token)) {
    return null;
  }
  return token;
}

export function isSafeInlineToken(inner: string): boolean {
  const unwrapped = unwrapSafeInlineCode(inner);
  return unwrapped !== null && unwrapped.length > 0;
}

export interface StrippedMarkdown {
  text: string;
  removedBlocks: number;
}

/**
 * Remove de forma estrutural tudo que é código ou conteúdo ativo antes da leitura do Markdown:
 * blocos cercados (``` e ~~~, inclusive não fechados), comentários HTML, <script>, <style>, <pre>,
 * <code>, <kbd>, <samp>, <iframe> etc.
 */
export function stripCodeAndActiveContent(rawMarkdown: string): StrippedMarkdown {
  let removedBlocks = 0;
  const count = (replacement: string) => () => {
    removedBlocks += 1;
    return replacement;
  };

  const text = (rawMarkdown ?? '')
    .replace(/<!--[\s\S]*?(?:-->|$)/g, '\n')
    .replace(/^[ \t]*```[\s\S]*?(?:^[ \t]*```[^\n]*$|(?![\s\S]))/gm, count('\n'))
    .replace(/^[ \t]*~~~[\s\S]*?(?:^[ \t]*~~~[^\n]*$|(?![\s\S]))/gm, count('\n'))
    .replace(
      /<(script|style|pre|textarea|iframe|object|embed|template|noscript|svg|math|form)\b[\s\S]*?(?:<\/\1\s*>|(?![\s\S]))/gi,
      count('\n')
    )
    .replace(/<code\b[^>]*>([\s\S]*?)<\/code\s*>/gi, (_match, inner: string) => {
      const unwrapped = unwrapSafeInlineCode(inner);
      if (unwrapped !== null) return unwrapped;
      removedBlocks += 1;
      return ` ${REMOVED_CODE_SENTINEL} `;
    })
    .replace(/<(kbd|samp|var)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, count(` ${REMOVED_CODE_SENTINEL} `));

  return { text, removedBlocks };
}

// ---------------------------------------------------------------------------
// Sanitização de textos que podem chegar ao post
// ---------------------------------------------------------------------------

export interface SanitizedText {
  text: string | null;
  removed: number;
}

/**
 * Sanitiza um parágrafo de prosa: descarta o parágrafo inteiro se houver tentativa de prompt
 * injection e remove, frase a frase, qualquer comando ou trecho de código.
 */
export function sanitizeProse(text: string, maxLen = 2400): SanitizedText {
  const clean = normalizeText(text);
  if (!clean) return { text: null, removed: 0 };
  if (looksLikePromptInjection(clean)) return { text: null, removed: 1 };

  const sentences = splitSentencesPreservingAbbreviations(clean);
  const kept = sentences.filter((sentence) => !looksLikeCommandOrCode(sentence));
  const removed = sentences.length - kept.length;
  const joined = kept.join(' ').trim();

  if (joined.length < 3) {
    return { text: null, removed: Math.max(1, removed) };
  }
  return { text: keepCompleteSentencesWithinLimit(joined, maxLen), removed };
}

/** Sanitiza um item curto (tópico de lista, título, commit): é mantido inteiro ou descartado. */
export function sanitizeItem(text: string, maxLen = 1200): SanitizedText {
  const clean = normalizeText(text);
  if (!clean) return { text: null, removed: 0 };
  if (isUnsafeForPost(clean)) return { text: null, removed: 1 };
  return { text: keepCompleteSentencesWithinLimit(clean, maxLen), removed: 0 };
}

function isPrivateOrLocalHost(hostname: string): boolean {
  const lower = hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (
    lower === 'localhost' ||
    lower === '::1' ||
    lower === '0.0.0.0' ||
    lower.endsWith('.local') ||
    lower.endsWith('.internal') ||
    lower.endsWith('.localhost')
  ) {
    return true;
  }
  const ipv4 = lower.match(/^(\d{1,3})\.(\d{1,3})\.\d{1,3}\.\d{1,3}$/);
  if (ipv4) {
    const a = Number(ipv4[1]);
    const b = Number(ipv4[2]);
    return (
      a === 0 ||
      a === 10 ||
      a === 127 ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168)
    );
  }
  return false;
}

/** Aceita apenas links http(s) públicos, sem credenciais, sem metacaracteres e sem apontar para scripts. */
export function toSafePublicUrl(rawUrl: string | null | undefined, requireHttps = false): string | null {
  if (!rawUrl) return null;
  const trimmed = rawUrl.trim();
  if (!trimmed || trimmed.length > 500) return null;
  if (/[\s<>"'`{}|\\^$]/.test(trimmed) || INVISIBLE_OR_CONTROL_TEST_REGEX.test(trimmed)) {
    return null;
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return null;
  }
  if (parsed.protocol !== 'https:' && (requireHttps || parsed.protocol !== 'http:')) return null;
  if (parsed.username || parsed.password) return null;
  if (isPrivateOrLocalHost(parsed.hostname)) return null;
  if (/\.(?:sh|bash|ps1|bat|cmd|vbs|exe|msi|dll|scr|jar|apk|appimage|deb|rpm|dmg|pkg|hta|wsf)$/i.test(parsed.pathname)) {
    return null;
  }
  return parsed.toString();
}
