import type {
  GeneratedPost,
  RepoAnalysis,
  SeoCriterionResult,
  SeoReport,
  SeoTipKey,
} from '@/types/repo';

export function hasSufficientContentForPosts(analysis: RepoAnalysis): boolean {
  const hasMeaningfulDescription = Boolean(
    analysis.description && analysis.description.trim().length >= 15
  );
  const hasCleanReadmeProse =
    analysis.hasReadme &&
    analysis.readmeLength >= 40 &&
    !(
      (analysis.securityFilteredCount ?? 0) > 0 &&
      analysis.summaryParagraphs.length === 0 &&
      analysis.features.length === 0
    );
  const hasDocProse =
    analysis.summaryParagraphs.length > 0 ||
    analysis.features.length > 0 ||
    hasCleanReadmeProse;
  const hasCodeOrStructure =
    analysis.techStack.length > 0 ||
    analysis.languages.length > 0 ||
    analysis.topDirectories.length > 0 ||
    Boolean(analysis.gameEngine);
  const hasCommitHistory = analysis.recentCommits.length > 0;

  if (hasDocProse) return true;
  if (hasMeaningfulDescription && (hasCodeOrStructure || hasCommitHistory || analysis.topics.length > 0)) {
    return true;
  }
  if (hasCodeOrStructure && hasCommitHistory) return true;
  if (analysis.techStack.length >= 2) return true;

  return false;
}

export function getInsufficientContentTips(analysis: RepoAnalysis): SeoTipKey[] {
  const tips: SeoTipKey[] = [];

  if (
    !analysis.hasReadme ||
    (analysis.summaryParagraphs.length === 0 && analysis.features.length === 0)
  ) {
    tips.push('add_readme');
  }
  if (!analysis.description || analysis.description.trim().length < 15) {
    tips.push('add_description');
  }
  if (
    analysis.techStack.length === 0 &&
    analysis.languages.length === 0 &&
    analysis.topDirectories.length === 0
  ) {
    tips.push('add_initial_code');
  }
  if (analysis.features.length < 2) {
    tips.push('add_features_list');
  }
  if (analysis.topics.length < 2) {
    tips.push('add_topics');
  }
  if (!analysis.homepageUrl) {
    tips.push('add_homepage');
  }

  return Array.from(new Set(tips)).slice(0, 5);
}

export function evaluateSeo(
  analysis: RepoAnalysis,
  shortPost: GeneratedPost,
  elaboratedPost: GeneratedPost
): SeoReport {
  const criteria: SeoCriterionResult[] = [];
  const tips: SeoReport['tips'] = [];

  // 1. Hook otimizado dentro da dobra (<= 180 chars)
  const hookPassed = shortPost.hookLength <= 180 && elaboratedPost.hookLength <= 180;
  criteria.push({
    id: 'hook_fold',
    passed: hookPassed,
    points: hookPassed ? 20 : 10,
    maxPoints: 20,
  });
  if (!hookPassed) tips.push('keep_hook_short');

  // 2. Proposta de valor / descrição clara no repositório
  const hasDescription = Boolean(analysis.description && analysis.description.length >= 15);
  const hasSummary = analysis.summaryParagraphs.length > 0;
  const valuePoints = hasDescription && hasSummary ? 20 : hasDescription || hasSummary ? 14 : 5;
  criteria.push({
    id: 'clear_value',
    passed: valuePoints >= 14,
    points: valuePoints,
    maxPoints: 20,
  });
  if (!hasDescription) tips.push('add_description');
  if (!analysis.hasReadme) tips.push('add_readme');

  // 3. Palavras-chave de stack técnica identificadas
  const techCount = analysis.techStack.length;
  const techPoints = techCount >= 3 ? 20 : techCount >= 1 ? 14 : 6;
  criteria.push({
    id: 'tech_keywords',
    passed: techCount >= 2,
    points: techPoints,
    maxPoints: 20,
  });

  // 4. Evidências funcionais reais (features do README ou commits recentes)
  const hasFeatures = analysis.features.length >= 2;
  const hasCommits = analysis.recentCommits.length >= 1;
  const evidencePoints = hasFeatures ? 15 : hasCommits ? 11 : 5;
  criteria.push({
    id: 'real_evidence',
    passed: hasFeatures || hasCommits,
    points: evidencePoints,
    maxPoints: 15,
  });
  if (!hasFeatures) tips.push('add_features_list');

  // 5. Descoberta do repositório (tópicos e/ou homepage/demo)
  const hasTopics = analysis.topics.length >= 2;
  const hasHomepage = Boolean(analysis.homepageUrl);
  const discoverPoints = hasTopics && hasHomepage ? 10 : hasTopics || hasHomepage ? 7 : 3;
  criteria.push({
    id: 'repo_discoverability',
    passed: discoverPoints >= 7,
    points: discoverPoints,
    maxPoints: 10,
  });
  if (!hasTopics) tips.push('add_topics');
  if (!hasHomepage) tips.push('add_homepage');

  // 6. Hashtags estratégicas (3 a 5) + CTA + link no post
  const hashtagsOk =
    shortPost.hashtags.length >= 3 &&
    shortPost.hashtags.length <= 5 &&
    elaboratedPost.hashtags.length >= 3 &&
    elaboratedPost.hashtags.length <= 5;
  const ctaOk =
    elaboratedPost.content.includes('?') &&
    elaboratedPost.content.includes(analysis.url) &&
    shortPost.content.includes(analysis.url);
  const ctaPoints = hashtagsOk && ctaOk ? 15 : 10;
  criteria.push({
    id: 'cta_hashtags',
    passed: hashtagsOk && ctaOk,
    points: ctaPoints,
    maxPoints: 15,
  });

  const score = Math.min(
    100,
    criteria.reduce((acc, item) => acc + item.points, 0)
  );

  const tier: SeoReport['tier'] =
    score >= 85 ? 'excellent' : score >= 70 ? 'good' : 'needs_work';

  return {
    score,
    tier,
    criteria,
    tips: Array.from(new Set(tips)).slice(0, 4),
  };
}
