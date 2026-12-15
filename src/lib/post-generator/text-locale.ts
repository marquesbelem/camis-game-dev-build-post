import type { Locale, RepoAnalysis } from '@/types/repo';

const PT_STOPWORDS_REGEX =
  /\b(para|com|que|uma|um|dos|das|nos|nas|por|sobre|entre|projeto|sistema|desenvolvimento|identidade|aplicação|ferramenta|código|jogos|público|sem|não|mais)\b/gi;

const EN_STOPWORDS_REGEX =
  /\b(for|with|that|the|and|from|this|into|project|system|development|identity|application|tool|code|games|public|without|built|using|driven)\b/gi;

const PT_DIACRITICS_REGEX = /[áàâãéêíóôõúçÁÀÂÃÉÊÍÓÔÕÚÇ]/g;

export function detectTextLocale(text: string): Locale | 'unknown' {
  const clean = text.trim();
  if (!clean) return 'unknown';

  const diacriticCount = (clean.match(PT_DIACRITICS_REGEX) ?? []).length;
  const ptWords = (clean.match(PT_STOPWORDS_REGEX) ?? []).length;
  const enWords = (clean.match(EN_STOPWORDS_REGEX) ?? []).length;

  const ptScore = diacriticCount * 2 + ptWords;
  const enScore = enWords;

  if (ptScore === 0 && enScore === 0) return 'unknown';
  if (ptScore > enScore) return 'pt';
  if (enScore > ptScore) return 'en';
  return 'unknown';
}

export function pickBestRepoSummary(
  analysis: Pick<RepoAnalysis, 'description' | 'summaryParagraphs'>,
  preferredLocale: Locale
): string | null {
  const candidates: string[] = [];
  if (analysis.description && analysis.description.trim().length >= 12) {
    candidates.push(analysis.description.trim());
  }
  for (const paragraph of analysis.summaryParagraphs) {
    if (paragraph.trim().length >= 20) {
      candidates.push(paragraph.trim());
    }
  }

  if (candidates.length === 0) return null;

  const matched = candidates.find((text) => detectTextLocale(text) === preferredLocale);
  return matched ?? candidates[0];
}

export function pickRepoParagraphsForLocale(
  analysis: Pick<RepoAnalysis, 'description' | 'summaryParagraphs'>,
  preferredLocale: Locale
): string[] {
  const rawCandidates: string[] = [];
  if (analysis.description && analysis.description.trim().length >= 12) {
    rawCandidates.push(analysis.description.trim());
  }
  for (const paragraph of analysis.summaryParagraphs) {
    const clean = paragraph.trim();
    if (clean.length >= 20 && !rawCandidates.includes(clean)) {
      rawCandidates.push(clean);
    }
  }

  if (rawCandidates.length === 0) return [];

  const matched = rawCandidates.filter((text) => detectTextLocale(text) === preferredLocale);
  const neutral = rawCandidates.filter((text) => detectTextLocale(text) === 'unknown');
  const others = rawCandidates.filter(
    (text) => detectTextLocale(text) !== preferredLocale && detectTextLocale(text) !== 'unknown'
  );

  return [...matched, ...neutral, ...others];
}

export function resolveEffectiveLocale(
  analysis: RepoAnalysis,
  requestedLocale?: Locale,
  respectRepoLocale = false
): Locale {
  const dominant = analysis.voiceProfile?.dominantLocale ?? 'unknown';

  if (!requestedLocale) {
    return dominant !== 'unknown' ? dominant : 'pt';
  }

  if (!respectRepoLocale) {
    return requestedLocale;
  }

  // If the repository has prose/features explicitly in the requested locale (e.g. bilingual README),
  // honor the requested locale; otherwise preserve the repository's dominant document language.
  const hasContentInRequested = [
    analysis.description ?? '',
    ...analysis.summaryParagraphs,
    ...analysis.features,
  ].some((text) => text.trim().length >= 15 && detectTextLocale(text) === requestedLocale);

  if (hasContentInRequested) {
    return requestedLocale;
  }

  return dominant !== 'unknown' ? dominant : requestedLocale;
}
