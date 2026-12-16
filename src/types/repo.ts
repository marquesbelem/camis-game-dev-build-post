export type RepoPlatform = 'github' | 'gitlab';

export type PostAngle = 'showcase' | 'devlog' | 'technical';

export type Locale = 'pt' | 'en';

export type VoiceTone = 'technical_formal' | 'direct_pragmatic' | 'casual_expressive';

export type VoicePerspective = 'first_singular' | 'first_plural' | 'impersonal';

export type EmojiDensity = 'none' | 'moderate' | 'rich';

export interface RepoVoiceProfile {
  dominantLocale: Locale | 'unknown';
  tone: VoiceTone;
  perspective: VoicePerspective;
  emojiDensity: EmojiDensity;
  preferredEmojis: string[];
  overviewHeading: string | null;
  featureHeading: string | null;
  architectureHeading: string | null;
}

export type ProjectCategory =
  | 'gamedev'
  | 'web'
  | 'backend'
  | 'mobile'
  | 'ai_data'
  | 'cli_tool'
  | 'software';

export interface RepoCommitSummary {
  sha: string;
  message: string;
  date: string;
}

export interface RepoImageItem {
  url: string;
  alt: string;
}

export interface ParsedRepoUrl {
  ok: true;
  platform: RepoPlatform;
  owner: string;
  repo: string;
  namespacePath: string;
  canonicalUrl: string;
}

export interface ParsedRepoUrlError {
  ok: false;
  errorCode:
    | 'EMPTY_URL'
    | 'INVALID_URL'
    | 'UNSUPPORTED_HOST'
    | 'MISSING_REPO_PATH'
    | 'SUSPICIOUS_INPUT'
    | 'FILE_LINK_NOT_ALLOWED';
}

export interface RepoAnalysis {
  platform: RepoPlatform;
  owner: string;
  name: string;
  fullName: string;
  url: string;
  defaultBranch: string;
  description: string | null;
  cleanTitle: string;
  summaryParagraphs: string[];
  features: string[];
  techStack: string[];
  languages: string[];
  gameEngine: string | null;
  projectCategory: ProjectCategory;
  topics: string[];
  stars: number;
  forks: number;
  license: string | null;
  homepageUrl: string | null;
  recentCommits: RepoCommitSummary[];
  topDirectories: string[];
  hasReadme: boolean;
  readmeLength: number;
  readmeImages: RepoImageItem[];
  fetchedViaFallback: boolean;
  updatedAt: string | null;
  sectionHeadings?: string[];
  sourceDocuments?: string[];
  voiceProfile?: RepoVoiceProfile;
  /** Quantidade de trechos (comandos, código, tentativas de prompt injection) descartados por segurança. */
  securityFilteredCount?: number;
}

export interface SeoCriterionResult {
  id:
    | 'hook_fold'
    | 'clear_value'
    | 'tech_keywords'
    | 'real_evidence'
    | 'repo_discoverability'
    | 'cta_hashtags';
  passed: boolean;
  points: number;
  maxPoints: number;
}

export type SeoTipKey =
  | 'add_readme'
  | 'add_description'
  | 'add_initial_code'
  | 'add_features_list'
  | 'add_topics'
  | 'add_homepage'
  | 'keep_hook_short';

export interface SeoReport {
  score: number;
  tier: 'needs_work' | 'good' | 'excellent';
  criteria: SeoCriterionResult[];
  tips: SeoTipKey[];
}

export interface GeneratedPost {
  variant: 'short' | 'elaborated';
  content: string;
  hookPreview: string;
  restPreview: string;
  hookLength: number;
  charCount: number;
  readingTimeSec: number;
  hashtags: string[];
}

export interface GeneratedPostPair {
  angle: PostAngle;
  locale: Locale;
  short: GeneratedPost;
  elaborated: GeneratedPost;
  seo: SeoReport;
}

export interface GeneratePostApiResponse {
  analysis: RepoAnalysis;
  initialPosts: GeneratedPostPair | null;
  insufficientContent?: boolean;
  tips?: SeoTipKey[];
}
