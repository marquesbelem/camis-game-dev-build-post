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

export function isTruncatedSnippet(text: string): boolean {
  return /(?:\.{3}|…)\s*$/.test(text.trim());
}

function normalizeWordsForComparison(text: string): string[] {
  return text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
}

export function areNearDuplicateParagraphs(a: string, b: string): boolean {
  const wordsA = normalizeWordsForComparison(a);
  const wordsB = normalizeWordsForComparison(b);
  if (wordsA.length === 0 || wordsB.length === 0) return false;

  const joinedA = wordsA.join(' ');
  const joinedB = wordsB.join(' ');
  const shorterLen = Math.min(joinedA.length, joinedB.length);
  if (shorterLen >= 18 && (joinedA.startsWith(joinedB) || joinedB.startsWith(joinedA))) {
    return true;
  }

  const setA = new Set(wordsA);
  const setB = new Set(wordsB);
  let intersection = 0;
  for (const w of setA) {
    if (setB.has(w)) intersection += 1;
  }
  const minSize = Math.min(setA.size, setB.size);
  return minSize > 0 && intersection / minSize >= 0.8;
}

interface CandidateParagraph {
  text: string;
  source: 'description' | 'summary';
  locale: Locale | 'unknown';
}

function deduplicateAndOrderBucket(bucket: CandidateParagraph[]): string[] {
  const deduped: CandidateParagraph[] = [];

  for (const item of bucket) {
    const existingIdx = deduped.findIndex((d) => areNearDuplicateParagraphs(d.text, item.text));
    if (existingIdx === -1) {
      deduped.push(item);
      continue;
    }

    const existing = deduped[existingIdx];
    const existingTruncated = isTruncatedSnippet(existing.text);
    const itemTruncated = isTruncatedSnippet(item.text);

    if (
      (existingTruncated && !itemTruncated) ||
      (existingTruncated === itemTruncated && item.text.length > existing.text.length)
    ) {
      deduped[existingIdx] = item;
    }
  }

  if (deduped.length >= 2 && deduped[0].source === 'description') {
    const firstSummaryIdx = deduped.findIndex((c) => c.source === 'summary');
    if (firstSummaryIdx > 0) {
      const desc = deduped[0].text;
      const summary = deduped[firstSummaryIdx].text;
      const shouldPromoteSummary =
        (isTruncatedSnippet(desc) && !isTruncatedSnippet(summary)) ||
        (desc.length < 55 && summary.length >= desc.length + 25);

      if (shouldPromoteSummary) {
        const [promoted] = deduped.splice(firstSummaryIdx, 1);
        deduped.unshift(promoted);
      }
    }
  }

  return deduped.map((c) => c.text);
}

export function pickRepoParagraphsForLocale(
  analysis: Pick<RepoAnalysis, 'description' | 'summaryParagraphs'>,
  preferredLocale: Locale
): string[] {
  const rawCandidates: CandidateParagraph[] = [];
  const hasUntruncatedSummary = analysis.summaryParagraphs.some(
    (p) => p.trim().length >= 20 && !isTruncatedSnippet(p)
  );
  if (analysis.description && analysis.description.trim().length >= 12) {
    const text = analysis.description.trim();
    if (!isTruncatedSnippet(text) || !hasUntruncatedSummary) {
      rawCandidates.push({ text, source: 'description', locale: detectTextLocale(text) });
    }
  }
  for (const paragraph of analysis.summaryParagraphs) {
    const clean = paragraph.trim();
    if (clean.length >= 20 && !rawCandidates.some((c) => c.text === clean)) {
      rawCandidates.push({ text: clean, source: 'summary', locale: detectTextLocale(clean) });
    }
  }

  if (rawCandidates.length === 0) return [];

  const matched = deduplicateAndOrderBucket(
    rawCandidates.filter((c) => c.locale === preferredLocale)
  );
  const neutral = deduplicateAndOrderBucket(
    rawCandidates.filter((c) => c.locale === 'unknown')
  );
  const others = deduplicateAndOrderBucket(
    rawCandidates.filter((c) => c.locale !== preferredLocale && c.locale !== 'unknown')
  );

  return [...matched, ...neutral, ...others];
}

export function pickBestRepoSummary(
  analysis: Pick<RepoAnalysis, 'description' | 'summaryParagraphs'>,
  preferredLocale: Locale
): string | null {
  return pickRepoParagraphsForLocale(analysis, preferredLocale)[0] ?? null;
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
