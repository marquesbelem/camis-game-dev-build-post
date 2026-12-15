import type {
  EmojiDensity,
  RepoAnalysis,
  RepoVoiceProfile,
  VoicePerspective,
  VoiceTone,
} from '@/types/repo';
import { detectTextLocale } from './text-locale';

export interface VoiceProfileInput {
  proseSamples: string[];
  sectionHeadings: string[];
  hasDocs: boolean;
  description?: string | null;
  commits?: string[];
}

const EMOJI_REGEX = /\p{Extended_Pictographic}/gu;

const PT_SINGULAR_REGEX =
  /\b(eu|meu|minha|meus|minhas|criei|desenvolvi|construí|implementei|aprendi|estruturei|projetei|publiquei)\b/gi;
const EN_SINGULAR_CASE_SENSITIVE_REGEX = /\bI\b/g;
const EN_SINGULAR_REGEX = /\b(my|mine|i've|i'm)\b/gi;
const EN_SINGULAR_VERB_REGEX =
  /\bi\s+(built|created|made|designed|developed|wrote|learned|implemented|shipped)\b/gi;

const PT_PLURAL_REGEX =
  /\b(nós|nosso|nossa|nossos|nossas|criamos|desenvolvemos|construímos|implementamos|estruturamos|lemos|projetamos|entregamos)\b/gi;
const EN_PLURAL_REGEX = /\b(we|our|ours|we've|we're)\b/gi;

const FORMAL_MARKERS_REGEX =
  /\b(arquitetura|protocolo|determinístico|determinística|especificação|pipeline|heurística|heurísticas|modular|abstração|escalável|resiliência|consistência|algoritmo|validação|infraestrutura|camadas|concorrência|latência|telemetria|architecture|protocol|deterministic|specification|heuristic|abstraction|scalable|resilience|consistency|algorithm|decoupled|inference|validation|infrastructure|concurrency|latency|telemetry|benchmark|throughput)\b/gi;

const CASUAL_MARKERS_REGEX =
  /\b(bora|curtiu|galera|incrível|divertido|diversão|aventura|jornada|carinho|paixão|irado|massa|awesome|fun|super|cool|exciting|adventure|journey|passion|love|blazingly|magic|enjoy)\b/gi;

const OVERVIEW_HEADING_REGEX =
  /(visão geral|sobre|contexto|motivação|proposta|objetivo|overview|about|context|motivation|why|background)/i;
const FEATURE_HEADING_REGEX =
  /(recurso|funcionalidade|destaque|entrega|diferencia|o que faz|feature|highlight|capabilit|deliverable|what it does)/i;
const ARCHITECTURE_HEADING_REGEX =
  /(arquitetura|engenharia|estrutura|como funciona|implementa|design|módulo|architecture|engineering|structure|how it works|under the hood|implementation|module)/i;

function stripHeadingDecorations(heading: string): string {
  return heading
    .replace(/\p{Extended_Pictographic}/gu, '')
    .replace(/^[\d.\s\-–—:]+/, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function pickAuthorialHeading(headings: string[], pattern: RegExp): string | null {
  for (const raw of headings) {
    const cleaned = stripHeadingDecorations(raw);
    if (cleaned.length >= 3 && pattern.test(cleaned)) {
      return cleaned;
    }
  }
  return null;
}

export function analyzeRepoVoice(input: VoiceProfileInput): RepoVoiceProfile {
  const proseCombined = [
    ...input.proseSamples,
    input.description ?? '',
  ]
    .filter(Boolean)
    .join('\n');

  const fallbackText = [proseCombined, ...(input.commits ?? [])]
    .filter(Boolean)
    .join('\n');

  // 1. Dominant locale
  const proseLocale = proseCombined.trim() ? detectTextLocale(proseCombined) : 'unknown';
  const dominantLocale =
    proseLocale !== 'unknown'
      ? proseLocale
      : fallbackText.trim()
        ? detectTextLocale(fallbackText)
        : 'unknown';

  // 2. Emoji density & preferred emojis
  const emojiMatches = proseCombined.match(EMOJI_REGEX) ?? [];
  const preferredEmojis: string[] = [];
  for (const emoji of emojiMatches) {
    if (!preferredEmojis.includes(emoji)) {
      preferredEmojis.push(emoji);
      if (preferredEmojis.length >= 5) break;
    }
  }

  let emojiDensity: EmojiDensity;
  if (input.hasDocs && emojiMatches.length === 0) {
    emojiDensity = 'none';
  } else if (emojiMatches.length >= 6) {
    emojiDensity = 'rich';
  } else {
    emojiDensity = 'moderate';
  }

  // 3. Narrative perspective
  const singularCount =
    (proseCombined.match(PT_SINGULAR_REGEX) ?? []).length +
    (proseCombined.match(EN_SINGULAR_CASE_SENSITIVE_REGEX) ?? []).length +
    (proseCombined.match(EN_SINGULAR_REGEX) ?? []).length +
    (proseCombined.match(EN_SINGULAR_VERB_REGEX) ?? []).length;

  const pluralCount =
    (proseCombined.match(PT_PLURAL_REGEX) ?? []).length +
    (proseCombined.match(EN_PLURAL_REGEX) ?? []).length;

  let perspective: VoicePerspective = 'impersonal';
  if (singularCount > pluralCount && singularCount >= 1) {
    perspective = 'first_singular';
  } else if (pluralCount > singularCount && pluralCount >= 1) {
    perspective = 'first_plural';
  }

  // 4. Tone
  const formalScore = (proseCombined.match(FORMAL_MARKERS_REGEX) ?? []).length;
  const exclamationCount = (proseCombined.match(/!/g) ?? []).length;
  const casualScore =
    (proseCombined.match(CASUAL_MARKERS_REGEX) ?? []).length +
    Math.min(3, exclamationCount);

  let tone: VoiceTone;
  if (casualScore > formalScore && (casualScore >= 2 || exclamationCount >= 2)) {
    tone = 'casual_expressive';
  } else if (formalScore >= 2 && formalScore >= casualScore) {
    tone = 'technical_formal';
  } else {
    tone = 'direct_pragmatic';
  }

  // 5. Authorial headings
  const overviewHeading = pickAuthorialHeading(input.sectionHeadings, OVERVIEW_HEADING_REGEX);
  const featureHeading = pickAuthorialHeading(input.sectionHeadings, FEATURE_HEADING_REGEX);
  const architectureHeading = pickAuthorialHeading(
    input.sectionHeadings,
    ARCHITECTURE_HEADING_REGEX
  );

  return {
    dominantLocale,
    tone,
    perspective,
    emojiDensity,
    preferredEmojis,
    overviewHeading,
    featureHeading,
    architectureHeading,
  };
}

export function resolveVoiceProfile(analysis: RepoAnalysis): RepoVoiceProfile {
  if (analysis.voiceProfile) {
    return analysis.voiceProfile;
  }
  return analyzeRepoVoice({
    proseSamples: [...analysis.summaryParagraphs, ...analysis.features],
    sectionHeadings: analysis.sectionHeadings ?? [],
    hasDocs: analysis.hasReadme,
    description: analysis.description,
    commits: analysis.recentCommits.map((c) => c.message),
  });
}
