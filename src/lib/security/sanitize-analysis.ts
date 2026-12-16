import type { RepoAnalysis, RepoImageItem, RepoVoiceProfile } from '@/types/repo';
import {
  looksLikeCommandOrCode,
  looksLikePromptInjection,
  normalizeText,
  sanitizeItem,
  sanitizeProse,
  toSafePublicUrl,
} from './content-safety';

const TECH_LABEL_REGEX = /^[\p{L}\p{N}][\p{L}\p{N} .#+()/-]{0,39}$/u;
const TOPIC_REGEX = /^[a-z0-9][a-z0-9-]{0,49}$/;
const DIRECTORY_REGEX = /^[\p{L}\p{N}_][\p{L}\p{N}_.-]{0,59}$/u;
const LICENSE_REGEX = /^[\p{L}\p{N}][\p{L}\p{N} .()+-]{0,79}$/u;
const REPO_NAME_REGEX = /^[A-Za-z0-9_][A-Za-z0-9._-]{0,99}$/;
const COMMIT_SHA_REGEX = /^[0-9a-f]{0,40}$/i;
const CANONICAL_REPO_URL_REGEX = /^https:\/\/(?:github\.com|gitlab\.com)\/[A-Za-z0-9_][A-Za-z0-9._/-]{2,300}$/;
const EMOJI_ONLY_REGEX = /^\p{Extended_Pictographic}[\uFE0F\u200D\p{Extended_Pictographic}]*$/u;

function humanizeRepoName(repoName: string): string {
  return repoName
    .replace(/[-_.]+/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase())
    .trim();
}

/**
 * Última barreira antes de qualquer dado do repositório chegar ao gerador de posts ou à UI.
 * Remove comandos, código, scripts e tentativas de prompt injection de TODOS os campos textuais
 * (descrição, título, parágrafos, funcionalidades, cabeçalhos, commits, stack, tópicos, links).
 * É idempotente: aplicar duas vezes não altera o resultado nem a contagem.
 */
export function sanitizeRepoAnalysis(analysis: RepoAnalysis): RepoAnalysis {
  let removed = 0;

  const prose = (text: string | null | undefined, maxLen?: number): string | null => {
    if (!text) return null;
    const result = sanitizeProse(text, maxLen);
    removed += result.removed;
    return result.text;
  };

  const item = (text: string | null | undefined, maxLen?: number): string | null => {
    if (!text) return null;
    const result = sanitizeItem(text, maxLen);
    removed += result.removed;
    return result.text;
  };

  const label = (text: string | null | undefined, pattern: RegExp): string | null => {
    if (!text) return null;
    const clean = normalizeText(text);
    if (!clean) return null;
    if (pattern.test(clean) && !looksLikeCommandOrCode(clean) && !looksLikePromptInjection(clean)) {
      return clean;
    }
    removed += 1;
    return null;
  };

  const notNull = <T,>(value: T | null): value is T => value !== null;

  const safeName = REPO_NAME_REGEX.test(analysis.name) ? analysis.name : 'repository';
  const fallbackTitle = humanizeRepoName(safeName);

  const safeUrl = CANONICAL_REPO_URL_REGEX.test(analysis.url)
    ? analysis.url
    : `https://${analysis.platform === 'gitlab' ? 'gitlab.com' : 'github.com'}/${
        /^[A-Za-z0-9._/-]+$/.test(analysis.fullName) ? analysis.fullName : safeName
      }`;

  const homepageCandidate = toSafePublicUrl(analysis.homepageUrl);
  if (analysis.homepageUrl && !homepageCandidate) removed += 1;

  const readmeImages: RepoImageItem[] = analysis.readmeImages
    .map((img) => {
      const url = toSafePublicUrl(img.url, true);
      if (!url) {
        removed += 1;
        return null;
      }
      return { url, alt: item(img.alt, 120) ?? fallbackTitle };
    })
    .filter(notNull);

  const voiceProfile: RepoVoiceProfile | undefined = analysis.voiceProfile
    ? {
        ...analysis.voiceProfile,
        preferredEmojis: analysis.voiceProfile.preferredEmojis.filter((e) => EMOJI_ONLY_REGEX.test(e)),
        overviewHeading: item(analysis.voiceProfile.overviewHeading, 80),
        featureHeading: item(analysis.voiceProfile.featureHeading, 80),
        architectureHeading: item(analysis.voiceProfile.architectureHeading, 80),
      }
    : undefined;

  const techStack = analysis.techStack.map((t) => label(t, TECH_LABEL_REGEX)).filter(notNull);
  const languages = analysis.languages.map((l) => label(l, TECH_LABEL_REGEX)).filter(notNull);
  const gameEngine = label(analysis.gameEngine, TECH_LABEL_REGEX);

  const sanitized: RepoAnalysis = {
    ...analysis,
    name: safeName,
    url: safeUrl,
    description: prose(analysis.description, 1200),
    cleanTitle: item(analysis.cleanTitle, 160) ?? fallbackTitle,
    summaryParagraphs: analysis.summaryParagraphs.map((p) => prose(p, 2400)).filter(notNull),
    features: analysis.features.map((f) => item(f, 1200)).filter(notNull),
    sectionHeadings: (analysis.sectionHeadings ?? []).map((h) => item(h, 80)).filter(notNull),
    techStack,
    languages,
    gameEngine,
    topics: analysis.topics
      .map((t) => normalizeText(t).toLowerCase())
      .filter((t) => TOPIC_REGEX.test(t)),
    topDirectories: analysis.topDirectories
      .map((d) => label(d, DIRECTORY_REGEX))
      .filter(notNull),
    license: label(analysis.license, LICENSE_REGEX),
    homepageUrl: homepageCandidate,
    recentCommits: analysis.recentCommits
      .map((commit) => {
        const message = item(commit.message, 400);
        if (!message) return null;
        return {
          sha: COMMIT_SHA_REGEX.test(commit.sha) ? commit.sha : '',
          message,
          date: /^[\d\-T:.+Z]{0,40}$/.test(commit.date) ? commit.date : '',
        };
      })
      .filter(notNull),
    readmeImages,
    voiceProfile,
  };

  sanitized.securityFilteredCount = (analysis.securityFilteredCount ?? 0) + removed;
  return sanitized;
}
