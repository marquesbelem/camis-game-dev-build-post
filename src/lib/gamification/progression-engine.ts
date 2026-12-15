export type TierId = 'bronze' | 'silver' | 'gold' | 'platinum' | 'diamond' | 'legend';

export type PaletteId =
  | 'neon-blue'
  | 'crimson-rose'
  | 'solar-orange'
  | 'arcane-violet'
  | 'emerald-mint'
  | 'classic-spectrum';

export type CosmeticSlot = 'title' | 'aura' | 'crest' | 'celebration';

export type AchievementId =
  | 'firstRepo'
  | 'devlogArchitect'
  | 'consistentCreator'
  | 'streakFlame'
  | 'postCrafter'
  | 'multiAngleMaster'
  | 'goldenVoice'
  | 'legendaryPublisher';

export type AchievementMetric = 'xp' | 'reposAnalyzed' | 'postsCopied' | 'anglesExplored' | 'bestStreak';

export type XpActionType = 'analyze_repo' | 'switch_angle' | 'copy_post' | 'copy_image';

export interface TierDefinition {
  index: number;
  id: TierId;
  xp: number;
  minLevel: number;
  colors: [string, string, string];
  spark: string;
  glow: string;
  glowStrong: string;
  symbol: string;
  symbolDark: string;
}

export interface PaletteModeTokens {
  accent: string;
  accentStrong: string;
  accentSoft: string;
  accentFg: string;
  ink: string;
  badge1: string;
  badge2: string;
  badgeFg: string;
  foil: [string, string, string];
}

export interface PaletteTierOverride {
  colors: [string, string, string];
  spark: string;
  glow: string;
  glowStrong: string;
  symbol: string;
  symbolDark: string;
}

export interface GamificationPaletteDefinition {
  id: PaletteId;
  swatches: [string, string, string];
  light: PaletteModeTokens;
  dark: PaletteModeTokens;
  supernovaBorder: string;
  supernovaConic: string;
  tiers: [
    PaletteTierOverride,
    PaletteTierOverride,
    PaletteTierOverride,
    PaletteTierOverride,
    PaletteTierOverride,
    PaletteTierOverride,
  ];
}

export interface AchievementDefinition {
  id: AchievementId;
  slot: CosmeticSlot;
  metric: AchievementMetric;
  goal: number;
  rank: 1 | 2;
  icon: string;
  crestLight: string;
  crestDark: string;
}

export interface ProgressionMetrics {
  reposAnalyzed: number;
  postsCopied: number;
  anglesExplored: number;
  imagesUsed: number;
}

export interface ProgressionState {
  xp: number;
  palette: PaletteId;
  pinnedTierIndex: number | null;
  streakDays: number;
  bestStreak: number;
  lastActiveDate: string | null;
  cursorFx: boolean;
  guildSupporter: boolean;
  disabledAchievements: AchievementId[];
  metrics: ProgressionMetrics;
  discoveredRepos: string[];
  exploredRepoAngles: string[];
  copiedVariants: string[];
  usedImages: string[];
}

export interface LevelAndSublevelInfo {
  level: number;
  unlockedTierIndex: number;
  subLevel: number;
  totalSubLevels: number;
  tierProgressPct: number;
  xpToNextTier: number;
  prestigeStars: number;
  xpToNextPrestige: number;
}

export interface ResolvedCosmeticSlots {
  title: AchievementDefinition | null;
  aura: AchievementDefinition | null;
  crest: AchievementDefinition | null;
  celebration: AchievementDefinition | null;
}

export interface XpActionMeta {
  repoUrl?: string;
  angle?: string;
  variant?: 'short' | 'elaborated';
  imageUrl?: string;
}

export interface AwardXpResult {
  state: ProgressionState;
  gainedXp: number;
  locked: boolean;
  tierUp: { fromIndex: number; toIndex: number } | null;
  newlyUnlockedAchievements: AchievementDefinition[];
}

export const PRESTIGE_STEP = 500;
export const SUBLEVELS_PER_TIER = 4;

export const TIERS: readonly TierDefinition[] = [
  {
    index: 0,
    id: 'bronze',
    xp: 0,
    minLevel: 1,
    colors: ['#C2410C', '#F59E0B', '#FDBA74'],
    spark: '#FDE047',
    glow: 'rgba(245, 158, 11, 0.28)',
    glowStrong: 'rgba(245, 158, 11, 0.5)',
    symbol: '/brand/symbols/mais-amarelo.png',
    symbolDark: '/brand/symbols/mais-branco.png',
  },
  {
    index: 1,
    id: 'silver',
    xp: 100,
    minLevel: 3,
    colors: ['#3B82F6', '#38BDF8', '#C4B5FD'],
    spark: '#E0F2FE',
    glow: 'rgba(56, 189, 248, 0.34)',
    glowStrong: 'rgba(56, 189, 248, 0.58)',
    symbol: '/brand/symbols/colchete-azul.png',
    symbolDark: '/brand/symbols/colchete-branco.png',
  },
  {
    index: 2,
    id: 'gold',
    xp: 300,
    minLevel: 6,
    colors: ['#D97706', '#FACC15', '#FB7185'],
    spark: '#FEF08A',
    glow: 'rgba(250, 204, 21, 0.38)',
    glowStrong: 'rgba(250, 204, 21, 0.64)',
    symbol: '/brand/symbols/estrela-amarela.png',
    symbolDark: '/brand/symbols/estrela-amarela.png',
  },
  {
    index: 3,
    id: 'platinum',
    xp: 700,
    minLevel: 10,
    colors: ['#06B6D4', '#38BDF8', '#A855F7'],
    spark: '#A5F3FC',
    glow: 'rgba(6, 182, 212, 0.4)',
    glowStrong: 'rgba(168, 85, 247, 0.62)',
    symbol: '/brand/symbols/x-azul.png',
    symbolDark: '/brand/symbols/x-branco.png',
  },
  {
    index: 4,
    id: 'diamond',
    xp: 1500,
    minLevel: 15,
    colors: ['#06B6D4', '#6366F1', '#EC4899'],
    spark: '#F5D0FE',
    glow: 'rgba(99, 102, 241, 0.44)',
    glowStrong: 'rgba(236, 72, 153, 0.66)',
    symbol: '/brand/symbols/estrela-azul.png',
    symbolDark: '/brand/symbols/estrela-azul.png',
  },
  {
    index: 5,
    id: 'legend',
    xp: 3000,
    minLevel: 22,
    colors: ['#F59E0B', '#22D3EE', '#EC4899'],
    spark: '#FDE047',
    glow: 'rgba(168, 85, 247, 0.48)',
    glowStrong: 'rgba(34, 211, 238, 0.72)',
    symbol: '/brand/symbols/estrela-roxa.png',
    symbolDark: '/brand/symbols/estrela-amarela.png',
  },
] as const;

export const PALETTE_ORDER: readonly PaletteId[] = [
  'neon-blue',
  'crimson-rose',
  'solar-orange',
  'arcane-violet',
  'emerald-mint',
  'classic-spectrum',
] as const;

export const GAMIFICATION_PALETTES: Record<PaletteId, GamificationPaletteDefinition> = {
  'neon-blue': {
    id: 'neon-blue',
    swatches: ['#1D4ED8', '#0284C7', '#38BDF8'],
    light: {
      accent: '#1D4ED8',
      accentStrong: '#1E40AF',
      accentSoft: 'rgba(29, 78, 216, 0.14)',
      accentFg: '#FFFFFF',
      ink: '#1D4ED8',
      badge1: '#1E40AF',
      badge2: '#0369A1',
      badgeFg: '#FFFFFF',
      foil: ['#1E3A8A', '#1D4ED8', '#0369A1'],
    },
    dark: {
      accent: '#2563EB',
      accentStrong: '#1D4ED8',
      accentSoft: 'rgba(37, 99, 235, 0.22)',
      accentFg: '#FFFFFF',
      ink: '#60A5FA',
      badge1: '#1D4ED8',
      badge2: '#0369A1',
      badgeFg: '#FFFFFF',
      foil: ['#93C5FD', '#38BDF8', '#67E8F9'],
    },
    supernovaBorder:
      'linear-gradient(135deg, #FDE047, #22D3EE, #3B82F6, #6366F1, #38BDF8, #F59E0B)',
    supernovaConic:
      'conic-gradient(#FDE047, #22D3EE, #3B82F6, #6366F1, #38BDF8, #F59E0B, #FDE047)',
    tiers: [
      {
        colors: ['#1E40AF', '#3B82F6', '#93C5FD'],
        spark: '#BAE6FD',
        glow: 'rgba(59, 130, 246, 0.28)',
        glowStrong: 'rgba(59, 130, 246, 0.5)',
        symbol: '/brand/symbols/mais-azul.png',
        symbolDark: '/brand/symbols/mais-branco.png',
      },
      {
        colors: ['#1D4ED8', '#0EA5E9', '#7DD3FC'],
        spark: '#E0F2FE',
        glow: 'rgba(14, 165, 233, 0.34)',
        glowStrong: 'rgba(14, 165, 233, 0.58)',
        symbol: '/brand/symbols/colchete-azul.png',
        symbolDark: '/brand/symbols/colchete-branco.png',
      },
      {
        colors: ['#0369A1', '#22D3EE', '#FACC15'],
        spark: '#FEF08A',
        glow: 'rgba(34, 211, 238, 0.38)',
        glowStrong: 'rgba(34, 211, 238, 0.62)',
        symbol: '/brand/symbols/estrela-azul.png',
        symbolDark: '/brand/symbols/estrela-amarela.png',
      },
      {
        colors: ['#1E3A8A', '#38BDF8', '#818CF8'],
        spark: '#A5F3FC',
        glow: 'rgba(56, 189, 248, 0.42)',
        glowStrong: 'rgba(129, 140, 248, 0.62)',
        symbol: '/brand/symbols/x-azul.png',
        symbolDark: '/brand/symbols/x-branco.png',
      },
      {
        colors: ['#0284C7', '#4F46E5', '#22D3EE'],
        spark: '#E0F2FE',
        glow: 'rgba(79, 70, 229, 0.44)',
        glowStrong: 'rgba(34, 211, 238, 0.66)',
        symbol: '/brand/symbols/estrela-azul.png',
        symbolDark: '/brand/symbols/estrela-azul.png',
      },
      {
        colors: ['#2563EB', '#22D3EE', '#FACC15'],
        spark: '#FDE047',
        glow: 'rgba(34, 211, 238, 0.5)',
        glowStrong: 'rgba(37, 99, 235, 0.72)',
        symbol: '/brand/symbols/estrela-azul.png',
        symbolDark: '/brand/symbols/estrela-amarela.png',
      },
    ],
  },
  'crimson-rose': {
    id: 'crimson-rose',
    swatches: ['#BE123C', '#E11D48', '#FB7185'],
    light: {
      accent: '#BE123C',
      accentStrong: '#9F1239',
      accentSoft: 'rgba(190, 18, 60, 0.14)',
      accentFg: '#FFFFFF',
      ink: '#BE123C',
      badge1: '#9F1239',
      badge2: '#BE123C',
      badgeFg: '#FFFFFF',
      foil: ['#881337', '#BE123C', '#9A3412'],
    },
    dark: {
      accent: '#E11D48',
      accentStrong: '#BE123C',
      accentSoft: 'rgba(225, 29, 72, 0.22)',
      accentFg: '#FFFFFF',
      ink: '#FDA4AF',
      badge1: '#BE123C',
      badge2: '#E11D48',
      badgeFg: '#FFFFFF',
      foil: ['#FDA4AF', '#FB7185', '#FDE047'],
    },
    supernovaBorder:
      'linear-gradient(135deg, #FB7185, #E11D48, #F59E0B, #EC4899, #A855F7, #FDE047)',
    supernovaConic:
      'conic-gradient(#FB7185, #E11D48, #F59E0B, #EC4899, #A855F7, #FDE047, #FB7185)',
    tiers: [
      {
        colors: ['#9F1239', '#E11D48', '#FDA4AF'],
        spark: '#FFE4E6',
        glow: 'rgba(225, 29, 72, 0.28)',
        glowStrong: 'rgba(225, 29, 72, 0.5)',
        symbol: '/brand/symbols/mais-amarelo.png',
        symbolDark: '/brand/symbols/mais-branco.png',
      },
      {
        colors: ['#BE123C', '#F43F5E', '#FDBA74'],
        spark: '#FECDD3',
        glow: 'rgba(244, 63, 94, 0.34)',
        glowStrong: 'rgba(244, 63, 94, 0.58)',
        symbol: '/brand/symbols/colchete-amarelo.png',
        symbolDark: '/brand/symbols/colchete-branco.png',
      },
      {
        colors: ['#B91C1C', '#FB7185', '#FACC15'],
        spark: '#FEF08A',
        glow: 'rgba(251, 113, 133, 0.38)',
        glowStrong: 'rgba(250, 204, 21, 0.6)',
        symbol: '/brand/symbols/estrela-amarela.png',
        symbolDark: '/brand/symbols/estrela-amarela.png',
      },
      {
        colors: ['#9F1239', '#EC4899', '#A855F7'],
        spark: '#F5D0FE',
        glow: 'rgba(236, 72, 153, 0.42)',
        glowStrong: 'rgba(168, 85, 247, 0.62)',
        symbol: '/brand/symbols/x-roxo.png',
        symbolDark: '/brand/symbols/x-branco.png',
      },
      {
        colors: ['#BE123C', '#DB2777', '#F59E0B'],
        spark: '#FDE047',
        glow: 'rgba(219, 39, 119, 0.44)',
        glowStrong: 'rgba(245, 158, 11, 0.64)',
        symbol: '/brand/symbols/estrela-roxa.png',
        symbolDark: '/brand/symbols/estrela-amarela.png',
      },
      {
        colors: ['#E11D48', '#F59E0B', '#A855F7'],
        spark: '#FDE047',
        glow: 'rgba(225, 29, 72, 0.5)',
        glowStrong: 'rgba(236, 72, 153, 0.72)',
        symbol: '/brand/symbols/estrela-roxa.png',
        symbolDark: '/brand/symbols/estrela-amarela.png',
      },
    ],
  },
  'solar-orange': {
    id: 'solar-orange',
    swatches: ['#C2410C', '#F59E0B', '#FDE047'],
    light: {
      accent: '#C2410C',
      accentStrong: '#9A3412',
      accentSoft: 'rgba(194, 65, 12, 0.14)',
      accentFg: '#FFFFFF',
      ink: '#B45309',
      badge1: '#9A3412',
      badge2: '#B45309',
      badgeFg: '#FFFFFF',
      foil: ['#7C2D12', '#C2410C', '#B45309'],
    },
    dark: {
      accent: '#F59E0B',
      accentStrong: '#FBBF24',
      accentSoft: 'rgba(245, 158, 11, 0.22)',
      accentFg: '#0F172A',
      ink: '#FCD34D',
      badge1: '#F59E0B',
      badge2: '#FBBF24',
      badgeFg: '#0F172A',
      foil: ['#FDE047', '#FBBF24', '#FDBA74'],
    },
    supernovaBorder:
      'linear-gradient(135deg, #FDE047, #F97316, #EA580C, #FB7185, #FACC15, #F59E0B)',
    supernovaConic:
      'conic-gradient(#FDE047, #F97316, #EA580C, #FB7185, #FACC15, #F59E0B, #FDE047)',
    tiers: [
      {
        colors: ['#9A3412', '#EA580C', '#FDBA74'],
        spark: '#FEF08A',
        glow: 'rgba(234, 88, 12, 0.28)',
        glowStrong: 'rgba(234, 88, 12, 0.5)',
        symbol: '/brand/symbols/mais-amarelo.png',
        symbolDark: '/brand/symbols/mais-branco.png',
      },
      {
        colors: ['#C2410C', '#F97316', '#FDE047'],
        spark: '#FEF9C3',
        glow: 'rgba(249, 115, 22, 0.34)',
        glowStrong: 'rgba(249, 115, 22, 0.58)',
        symbol: '/brand/symbols/colchete-amarelo.png',
        symbolDark: '/brand/symbols/colchete-branco.png',
      },
      {
        colors: ['#B45309', '#F59E0B', '#FDE047'],
        spark: '#FEF08A',
        glow: 'rgba(245, 158, 11, 0.38)',
        glowStrong: 'rgba(253, 224, 71, 0.62)',
        symbol: '/brand/symbols/estrela-amarela.png',
        symbolDark: '/brand/symbols/estrela-amarela.png',
      },
      {
        colors: ['#C2410C', '#F59E0B', '#FB7185'],
        spark: '#FDE047',
        glow: 'rgba(245, 158, 11, 0.42)',
        glowStrong: 'rgba(251, 113, 133, 0.62)',
        symbol: '/brand/symbols/x-amarelo.png',
        symbolDark: '/brand/symbols/x-branco.png',
      },
      {
        colors: ['#D97706', '#EA580C', '#FACC15'],
        spark: '#FEF08A',
        glow: 'rgba(234, 88, 12, 0.44)',
        glowStrong: 'rgba(250, 204, 21, 0.66)',
        symbol: '/brand/symbols/estrela-amarela.png',
        symbolDark: '/brand/symbols/estrela-amarela.png',
      },
      {
        colors: ['#EA580C', '#FACC15', '#FB7185'],
        spark: '#FEF08A',
        glow: 'rgba(245, 158, 11, 0.5)',
        glowStrong: 'rgba(234, 88, 12, 0.72)',
        symbol: '/brand/symbols/estrela-amarela.png',
        symbolDark: '/brand/symbols/estrela-amarela.png',
      },
    ],
  },
  'arcane-violet': {
    id: 'arcane-violet',
    swatches: ['#6D28D9', '#A855F7', '#EC4899'],
    light: {
      accent: '#6D28D9',
      accentStrong: '#5B21B6',
      accentSoft: 'rgba(109, 40, 217, 0.14)',
      accentFg: '#FFFFFF',
      ink: '#6D28D9',
      badge1: '#5B21B6',
      badge2: '#7E22CE',
      badgeFg: '#FFFFFF',
      foil: ['#4C1D95', '#6D28D9', '#86198F'],
    },
    dark: {
      accent: '#7C3AED',
      accentStrong: '#6D28D9',
      accentSoft: 'rgba(124, 58, 237, 0.24)',
      accentFg: '#FFFFFF',
      ink: '#C4B5FD',
      badge1: '#6D28D9',
      badge2: '#7C3AED',
      badgeFg: '#FFFFFF',
      foil: ['#DDD6FE', '#C084FC', '#F472B6'],
    },
    supernovaBorder:
      'linear-gradient(135deg, #C084FC, #7C3AED, #EC4899, #22D3EE, #FDE047, #A855F7)',
    supernovaConic:
      'conic-gradient(#C084FC, #7C3AED, #EC4899, #22D3EE, #FDE047, #A855F7, #C084FC)',
    tiers: [
      {
        colors: ['#5B21B6', '#7C3AED', '#C4B5FD'],
        spark: '#EDE9FE',
        glow: 'rgba(124, 58, 237, 0.28)',
        glowStrong: 'rgba(124, 58, 237, 0.5)',
        symbol: '/brand/symbols/mais-roxo.png',
        symbolDark: '/brand/symbols/mais-branco.png',
      },
      {
        colors: ['#6D28D9', '#A855F7', '#E9D5FF'],
        spark: '#F3E8FF',
        glow: 'rgba(168, 85, 247, 0.34)',
        glowStrong: 'rgba(168, 85, 247, 0.58)',
        symbol: '/brand/symbols/colchete-roxo.png',
        symbolDark: '/brand/symbols/colchete-branco.png',
      },
      {
        colors: ['#7E22CE', '#C084FC', '#F472B6'],
        spark: '#FAE8FF',
        glow: 'rgba(192, 132, 252, 0.38)',
        glowStrong: 'rgba(244, 114, 182, 0.6)',
        symbol: '/brand/symbols/estrela-roxa.png',
        symbolDark: '/brand/symbols/estrela-amarela.png',
      },
      {
        colors: ['#5B21B6', '#EC4899', '#38BDF8'],
        spark: '#F5D0FE',
        glow: 'rgba(236, 72, 153, 0.42)',
        glowStrong: 'rgba(56, 189, 248, 0.6)',
        symbol: '/brand/symbols/x-roxo.png',
        symbolDark: '/brand/symbols/x-branco.png',
      },
      {
        colors: ['#6D28D9', '#D946EF', '#22D3EE'],
        spark: '#FAE8FF',
        glow: 'rgba(217, 70, 239, 0.44)',
        glowStrong: 'rgba(34, 211, 238, 0.64)',
        symbol: '/brand/symbols/estrela-roxa.png',
        symbolDark: '/brand/symbols/estrela-roxa.png',
      },
      {
        colors: ['#7C3AED', '#EC4899', '#FACC15'],
        spark: '#FDE047',
        glow: 'rgba(168, 85, 247, 0.5)',
        glowStrong: 'rgba(236, 72, 153, 0.72)',
        symbol: '/brand/symbols/estrela-roxa.png',
        symbolDark: '/brand/symbols/estrela-amarela.png',
      },
    ],
  },
  'emerald-mint': {
    id: 'emerald-mint',
    swatches: ['#047857', '#10B981', '#2DD4BF'],
    light: {
      accent: '#047857',
      accentStrong: '#065F46',
      accentSoft: 'rgba(4, 120, 87, 0.14)',
      accentFg: '#FFFFFF',
      ink: '#047857',
      badge1: '#065F46',
      badge2: '#0F766E',
      badgeFg: '#FFFFFF',
      foil: ['#064E3B', '#047857', '#0F766E'],
    },
    dark: {
      accent: '#10B981',
      accentStrong: '#34D399',
      accentSoft: 'rgba(16, 185, 129, 0.22)',
      accentFg: '#022C22',
      ink: '#6EE7B7',
      badge1: '#10B981',
      badge2: '#34D399',
      badgeFg: '#022C22',
      foil: ['#A7F3D0', '#34D399', '#67E8F9'],
    },
    supernovaBorder:
      'linear-gradient(135deg, #34D399, #10B981, #2DD4BF, #22D3EE, #FACC15, #059669)',
    supernovaConic:
      'conic-gradient(#34D399, #10B981, #2DD4BF, #22D3EE, #FACC15, #059669, #34D399)',
    tiers: [
      {
        colors: ['#065F46', '#10B981', '#6EE7B7'],
        spark: '#D1FAE5',
        glow: 'rgba(16, 185, 129, 0.28)',
        glowStrong: 'rgba(16, 185, 129, 0.5)',
        symbol: '/brand/symbols/mais-azul.png',
        symbolDark: '/brand/symbols/mais-branco.png',
      },
      {
        colors: ['#047857', '#2DD4BF', '#A7F3D0'],
        spark: '#CCFBF1',
        glow: 'rgba(45, 212, 191, 0.34)',
        glowStrong: 'rgba(45, 212, 191, 0.58)',
        symbol: '/brand/symbols/colchete-azul.png',
        symbolDark: '/brand/symbols/colchete-branco.png',
      },
      {
        colors: ['#0F766E', '#10B981', '#FACC15'],
        spark: '#FEF08A',
        glow: 'rgba(16, 185, 129, 0.38)',
        glowStrong: 'rgba(250, 204, 21, 0.58)',
        symbol: '/brand/symbols/estrela-amarela.png',
        symbolDark: '/brand/symbols/estrela-amarela.png',
      },
      {
        colors: ['#047857', '#06B6D4', '#34D399'],
        spark: '#A5F3FC',
        glow: 'rgba(6, 182, 212, 0.42)',
        glowStrong: 'rgba(52, 211, 153, 0.6)',
        symbol: '/brand/symbols/x-azul.png',
        symbolDark: '/brand/symbols/x-branco.png',
      },
      {
        colors: ['#059669', '#22D3EE', '#A7F3D0'],
        spark: '#CCFBF1',
        glow: 'rgba(34, 211, 238, 0.44)',
        glowStrong: 'rgba(16, 185, 129, 0.64)',
        symbol: '/brand/symbols/estrela-azul.png',
        symbolDark: '/brand/symbols/estrela-azul.png',
      },
      {
        colors: ['#10B981', '#22D3EE', '#FACC15'],
        spark: '#FDE047',
        glow: 'rgba(16, 185, 129, 0.5)',
        glowStrong: 'rgba(34, 211, 238, 0.7)',
        symbol: '/brand/symbols/estrela-amarela.png',
        symbolDark: '/brand/symbols/estrela-amarela.png',
      },
    ],
  },
  'classic-spectrum': {
    id: 'classic-spectrum',
    swatches: ['#C2410C', '#2563EB', '#A855F7'],
    light: {
      accent: '#1D4ED8',
      accentStrong: '#1E40AF',
      accentSoft: 'rgba(29, 78, 216, 0.14)',
      accentFg: '#FFFFFF',
      ink: '#1D4ED8',
      badge1: '#1E40AF',
      badge2: '#1D4ED8',
      badgeFg: '#FFFFFF',
      foil: ['#9A3412', '#1D4ED8', '#6D28D9'],
    },
    dark: {
      accent: '#2563EB',
      accentStrong: '#1D4ED8',
      accentSoft: 'rgba(37, 99, 235, 0.22)',
      accentFg: '#FFFFFF',
      ink: '#60A5FA',
      badge1: '#1D4ED8',
      badge2: '#2563EB',
      badgeFg: '#FFFFFF',
      foil: ['#FDE047', '#38BDF8', '#C084FC'],
    },
    supernovaBorder:
      'linear-gradient(135deg, #FDE047, #22D3EE, #3B82F6, #A855F7, #EC4899, #F59E0B)',
    supernovaConic:
      'conic-gradient(#FDE047, #22D3EE, #3B82F6, #A855F7, #EC4899, #F59E0B, #FDE047)',
    tiers: [
      {
        colors: TIERS[0].colors,
        spark: TIERS[0].spark,
        glow: TIERS[0].glow,
        glowStrong: TIERS[0].glowStrong,
        symbol: TIERS[0].symbol,
        symbolDark: TIERS[0].symbolDark,
      },
      {
        colors: TIERS[1].colors,
        spark: TIERS[1].spark,
        glow: TIERS[1].glow,
        glowStrong: TIERS[1].glowStrong,
        symbol: TIERS[1].symbol,
        symbolDark: TIERS[1].symbolDark,
      },
      {
        colors: TIERS[2].colors,
        spark: TIERS[2].spark,
        glow: TIERS[2].glow,
        glowStrong: TIERS[2].glowStrong,
        symbol: TIERS[2].symbol,
        symbolDark: TIERS[2].symbolDark,
      },
      {
        colors: TIERS[3].colors,
        spark: TIERS[3].spark,
        glow: TIERS[3].glow,
        glowStrong: TIERS[3].glowStrong,
        symbol: TIERS[3].symbol,
        symbolDark: TIERS[3].symbolDark,
      },
      {
        colors: TIERS[4].colors,
        spark: TIERS[4].spark,
        glow: TIERS[4].glow,
        glowStrong: TIERS[4].glowStrong,
        symbol: TIERS[4].symbol,
        symbolDark: TIERS[4].symbolDark,
      },
      {
        colors: TIERS[5].colors,
        spark: TIERS[5].spark,
        glow: TIERS[5].glow,
        glowStrong: TIERS[5].glowStrong,
        symbol: TIERS[5].symbol,
        symbolDark: TIERS[5].symbolDark,
      },
    ],
  },
};

export const ACHIEVEMENTS: readonly AchievementDefinition[] = [
  {
    id: 'firstRepo',
    slot: 'title',
    metric: 'reposAnalyzed',
    goal: 1,
    rank: 1,
    icon: '/brand/symbols/mais-azul.png',
    crestLight: '/brand/symbols/mais-azul.png',
    crestDark: '/brand/symbols/mais-branco.png',
  },
  {
    id: 'devlogArchitect',
    slot: 'title',
    metric: 'xp',
    goal: 300,
    rank: 2,
    icon: '/brand/symbols/colchete-roxo.png',
    crestLight: '/brand/symbols/colchete-roxo.png',
    crestDark: '/brand/symbols/colchete-branco.png',
  },
  {
    id: 'consistentCreator',
    slot: 'aura',
    metric: 'postsCopied',
    goal: 2,
    rank: 1,
    icon: '/brand/symbols/estrela-amarela.png',
    crestLight: '/brand/symbols/estrela-amarela.png',
    crestDark: '/brand/symbols/estrela-amarela.png',
  },
  {
    id: 'streakFlame',
    slot: 'aura',
    metric: 'bestStreak',
    goal: 3,
    rank: 2,
    icon: '/brand/symbols/estrela-roxa.png',
    crestLight: '/brand/symbols/estrela-roxa.png',
    crestDark: '/brand/symbols/estrela-amarela.png',
  },
  {
    id: 'postCrafter',
    slot: 'crest',
    metric: 'postsCopied',
    goal: 1,
    rank: 1,
    icon: '/brand/symbols/colchete-amarelo.png',
    crestLight: '/brand/symbols/colchete-amarelo.png',
    crestDark: '/brand/symbols/colchete-branco.png',
  },
  {
    id: 'multiAngleMaster',
    slot: 'crest',
    metric: 'anglesExplored',
    goal: 3,
    rank: 2,
    icon: '/brand/symbols/x-roxo.png',
    crestLight: '/brand/symbols/x-roxo.png',
    crestDark: '/brand/symbols/x-amarelo.png',
  },
  {
    id: 'goldenVoice',
    slot: 'celebration',
    metric: 'xp',
    goal: 300,
    rank: 1,
    icon: '/brand/symbols/estrela-amarela.png',
    crestLight: '/brand/symbols/estrela-amarela.png',
    crestDark: '/brand/symbols/estrela-amarela.png',
  },
  {
    id: 'legendaryPublisher',
    slot: 'celebration',
    metric: 'xp',
    goal: 1500,
    rank: 2,
    icon: '/brand/symbols/x-amarelo.png',
    crestLight: '/brand/symbols/x-amarelo.png',
    crestDark: '/brand/symbols/x-amarelo.png',
  },
] as const;

export function createInitialProgressionState(
  palette: PaletteId = 'solar-orange'
): ProgressionState {
  return {
    xp: 0,
    palette,
    pinnedTierIndex: null,
    streakDays: 0,
    bestStreak: 0,
    lastActiveDate: null,
    cursorFx: true,
    guildSupporter: false,
    disabledAchievements: [],
    metrics: {
      reposAnalyzed: 0,
      postsCopied: 0,
      anglesExplored: 0,
      imagesUsed: 0,
    },
    discoveredRepos: [],
    exploredRepoAngles: [],
    copiedVariants: [],
    usedImages: [],
  };
}

export function isValidPaletteId(value: unknown): value is PaletteId {
  return typeof value === 'string' && value in GAMIFICATION_PALETTES;
}

export function parseProgressionState(
  rawJson: string | null,
  defaultPalette: PaletteId = 'solar-orange'
): ProgressionState {
  const base = createInitialProgressionState(defaultPalette);
  if (!rawJson) return base;
  try {
    const parsed = JSON.parse(rawJson) as Partial<ProgressionState>;
    const validIds = new Set(ACHIEVEMENTS.map((a) => a.id));
    return {
      ...base,
      xp: typeof parsed.xp === 'number' && parsed.xp >= 0 ? Math.floor(parsed.xp) : 0,
      palette: isValidPaletteId(parsed.palette) ? parsed.palette : defaultPalette,
      pinnedTierIndex:
        typeof parsed.pinnedTierIndex === 'number' &&
        parsed.pinnedTierIndex >= 0 &&
        parsed.pinnedTierIndex < TIERS.length
          ? parsed.pinnedTierIndex
          : null,
      streakDays: typeof parsed.streakDays === 'number' && parsed.streakDays >= 0 ? parsed.streakDays : 0,
      bestStreak: typeof parsed.bestStreak === 'number' && parsed.bestStreak >= 0 ? parsed.bestStreak : 0,
      lastActiveDate: typeof parsed.lastActiveDate === 'string' ? parsed.lastActiveDate : null,
      cursorFx: typeof parsed.cursorFx === 'boolean' ? parsed.cursorFx : true,
      guildSupporter: typeof parsed.guildSupporter === 'boolean' ? parsed.guildSupporter : false,
      disabledAchievements: Array.isArray(parsed.disabledAchievements)
        ? parsed.disabledAchievements.filter((id): id is AchievementId => validIds.has(id as AchievementId))
        : [],
      metrics: {
        reposAnalyzed: parsed.metrics?.reposAnalyzed ?? 0,
        postsCopied: parsed.metrics?.postsCopied ?? 0,
        anglesExplored: parsed.metrics?.anglesExplored ?? 0,
        imagesUsed: parsed.metrics?.imagesUsed ?? 0,
      },
      discoveredRepos: Array.isArray(parsed.discoveredRepos) ? parsed.discoveredRepos : [],
      exploredRepoAngles: Array.isArray(parsed.exploredRepoAngles) ? parsed.exploredRepoAngles : [],
      copiedVariants: Array.isArray(parsed.copiedVariants) ? parsed.copiedVariants : [],
      usedImages: Array.isArray(parsed.usedImages) ? parsed.usedImages : [],
    };
  } catch {
    return base;
  }
}

export function getUnlockedTierIndex(xp: number): number {
  let unlocked = 0;
  for (const tier of TIERS) {
    if (xp >= tier.xp) {
      unlocked = tier.index;
    }
  }
  return unlocked;
}

export function isXpProgressionLocked(xp: number, pinnedTierIndex: number | null): boolean {
  if (pinnedTierIndex === null) return false;
  return pinnedTierIndex < getUnlockedTierIndex(xp);
}

export function getActiveTierIndex(xp: number, pinnedTierIndex: number | null): number {
  const unlocked = getUnlockedTierIndex(xp);
  if (pinnedTierIndex !== null && pinnedTierIndex >= 0 && pinnedTierIndex < unlocked) {
    return pinnedTierIndex;
  }
  return unlocked;
}

export function computeLevelAndSublevel(xp: number): LevelAndSublevelInfo {
  const safeXp = Math.max(0, Math.floor(xp));
  const unlockedTierIndex = getUnlockedTierIndex(safeXp);
  const currentTier = TIERS[unlockedTierIndex];
  const nextTier = TIERS[unlockedTierIndex + 1] ?? null;

  if (!nextTier) {
    const extraXp = Math.max(0, safeXp - currentTier.xp);
    const prestigeStars = Math.floor(extraXp / PRESTIGE_STEP);
    const xpIntoPrestige = extraXp % PRESTIGE_STEP;
    const xpToNextPrestige = PRESTIGE_STEP - xpIntoPrestige;
    const tierProgressPct = Math.min(100, Math.round((xpIntoPrestige / PRESTIGE_STEP) * 100));
    const subLevel = Math.min(
      SUBLEVELS_PER_TIER,
      Math.floor((xpIntoPrestige / PRESTIGE_STEP) * SUBLEVELS_PER_TIER) + 1
    );
    const level = currentTier.minLevel + prestigeStars * 2 + Math.floor(xpIntoPrestige / 250);
    return {
      level,
      unlockedTierIndex,
      subLevel,
      totalSubLevels: SUBLEVELS_PER_TIER,
      tierProgressPct,
      xpToNextTier: 0,
      prestigeStars,
      xpToNextPrestige,
    };
  }

  const span = nextTier.xp - currentTier.xp;
  const intoTier = safeXp - currentTier.xp;
  const ratio = Math.max(0, Math.min(1, intoTier / span));
  const tierProgressPct = Math.round(ratio * 100);
  const subLevel = Math.min(
    SUBLEVELS_PER_TIER,
    Math.floor(ratio * SUBLEVELS_PER_TIER) + 1
  );
  const levelSpan = nextTier.minLevel - currentTier.minLevel;
  const level = currentTier.minLevel + Math.floor(ratio * levelSpan);

  return {
    level,
    unlockedTierIndex,
    subLevel,
    totalSubLevels: SUBLEVELS_PER_TIER,
    tierProgressPct,
    xpToNextTier: Math.max(0, nextTier.xp - safeXp),
    prestigeStars: 0,
    xpToNextPrestige: 0,
  };
}

export function getAchievementMetricValue(
  state: ProgressionState,
  metric: AchievementMetric
): number {
  switch (metric) {
    case 'xp':
      return state.xp;
    case 'reposAnalyzed':
      return state.metrics.reposAnalyzed;
    case 'postsCopied':
      return state.metrics.postsCopied;
    case 'anglesExplored':
      return state.metrics.anglesExplored;
    case 'bestStreak':
      return state.bestStreak;
  }
}

export function isAchievementUnlocked(
  state: ProgressionState,
  ach: AchievementDefinition
): boolean {
  return getAchievementMetricValue(state, ach.metric) >= ach.goal;
}

export function resolveCosmeticSlots(state: ProgressionState): ResolvedCosmeticSlots {
  const disabledSet = new Set(state.disabledAchievements);
  const result: ResolvedCosmeticSlots = {
    title: null,
    aura: null,
    crest: null,
    celebration: null,
  };

  for (const ach of ACHIEVEMENTS) {
    if (!isAchievementUnlocked(state, ach)) continue;
    if (disabledSet.has(ach.id)) continue;
    const current = result[ach.slot];
    if (!current || ach.rank > current.rank) {
      result[ach.slot] = ach;
    }
  }

  return result;
}

export function applyPaletteSwitch(
  state: ProgressionState,
  nextPalette: PaletteId
): ProgressionState {
  if (!isValidPaletteId(nextPalette) || state.palette === nextPalette) {
    return state;
  }
  return {
    ...state,
    palette: nextPalette,
  };
}

export function toggleAchievementCosmeticState(
  state: ProgressionState,
  achievementId: AchievementId
): ProgressionState {
  const target = ACHIEVEMENTS.find((a) => a.id === achievementId);
  if (!target || !isAchievementUnlocked(state, target)) {
    return state;
  }
  const disabled = new Set(state.disabledAchievements);
  if (disabled.has(achievementId)) {
    disabled.delete(achievementId);
  } else {
    disabled.add(achievementId);
  }
  return {
    ...state,
    disabledAchievements: Array.from(disabled),
  };
}

function getLocalIsoDate(now: Date = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function isYesterday(prevIso: string, todayIso: string): boolean {
  const prev = new Date(`${prevIso}T00:00:00Z`);
  const today = new Date(`${todayIso}T00:00:00Z`);
  const diffDays = Math.round((today.getTime() - prev.getTime()) / 86_400_000);
  return diffDays === 1;
}

export function awardActionXp(
  state: ProgressionState,
  action: XpActionType,
  meta: XpActionMeta = {},
  todayIso: string = getLocalIsoDate()
): AwardXpResult {
  if (isXpProgressionLocked(state.xp, state.pinnedTierIndex)) {
    return {
      state,
      gainedXp: 0,
      locked: true,
      tierUp: null,
      newlyUnlockedAchievements: [],
    };
  }

  let nextStreak = state.streakDays;
  if (!state.lastActiveDate) {
    nextStreak = 1;
  } else if (state.lastActiveDate !== todayIso) {
    nextStreak = isYesterday(state.lastActiveDate, todayIso) ? state.streakDays + 1 : 1;
  }
  const nextBestStreak = Math.max(state.bestStreak, nextStreak);

  let baseXp = 0;
  const nextMetrics = { ...state.metrics };
  let discoveredRepos = state.discoveredRepos;
  let exploredRepoAngles = state.exploredRepoAngles;
  let copiedVariants = state.copiedVariants;
  let usedImages = state.usedImages;

  const repoKey = (meta.repoUrl ?? '').trim().toLowerCase();

  if (action === 'analyze_repo') {
    const isNewRepo = repoKey.length > 0 && !discoveredRepos.includes(repoKey);
    baseXp = isNewRepo ? 55 : 35;
    nextMetrics.reposAnalyzed += 1;
    if (isNewRepo) {
      discoveredRepos = [...discoveredRepos, repoKey];
    }
  } else if (action === 'switch_angle') {
    const angleKey = `${repoKey}::${meta.angle ?? 'showcase'}`;
    if (!exploredRepoAngles.includes(angleKey)) {
      baseXp = 10;
      nextMetrics.anglesExplored += 1;
      exploredRepoAngles = [...exploredRepoAngles, angleKey];
    }
  } else if (action === 'copy_post') {
    const variantKey = `${repoKey}::${meta.angle ?? 'showcase'}::${meta.variant ?? 'short'}`;
    const isNewVariant = !copiedVariants.includes(variantKey);
    baseXp = isNewVariant ? 25 : 10;
    nextMetrics.postsCopied += 1;
    if (isNewVariant) {
      copiedVariants = [...copiedVariants, variantKey];
    }
  } else if (action === 'copy_image') {
    const imgKey = `${repoKey}::${meta.imageUrl ?? 'media'}`;
    if (!usedImages.includes(imgKey)) {
      baseXp = 15;
      nextMetrics.imagesUsed += 1;
      usedImages = [...usedImages, imgKey];
    }
  }

  const streakMultiplier = nextStreak >= 2 ? 1.15 : 1;
  const gainedXp = baseXp > 0 ? Math.round(baseXp * streakMultiplier) : 0;

  const prevUnlockedTier = getUnlockedTierIndex(state.xp);
  const nextState: ProgressionState = {
    ...state,
    xp: state.xp + gainedXp,
    streakDays: nextStreak,
    bestStreak: nextBestStreak,
    lastActiveDate: todayIso,
    metrics: nextMetrics,
    discoveredRepos,
    exploredRepoAngles,
    copiedVariants,
    usedImages,
  };

  const nextUnlockedTier = getUnlockedTierIndex(nextState.xp);
  const tierUp =
    nextUnlockedTier > prevUnlockedTier
      ? { fromIndex: prevUnlockedTier, toIndex: nextUnlockedTier }
      : null;

  const newlyUnlockedAchievements = ACHIEVEMENTS.filter(
    (ach) => !isAchievementUnlocked(state, ach) && isAchievementUnlocked(nextState, ach)
  );

  return {
    state: nextState,
    gainedXp,
    locked: false,
    tierUp,
    newlyUnlockedAchievements,
  };
}
