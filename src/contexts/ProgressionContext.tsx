'use client';

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { useAppPreferences } from '@/contexts/AppPreferencesContext';
import {
  GAMIFICATION_PALETTES,
  TIERS,
  applyPaletteSwitch,
  awardActionXp,
  computeLevelAndSublevel,
  createInitialProgressionState,
  getActiveTierIndex,
  isXpProgressionLocked,
  parseProgressionState,
  resolveCosmeticSlots,
  toggleAchievementCosmeticState,
  type AchievementId,
  type LevelAndSublevelInfo,
  type PaletteId,
  type ProgressionState,
  type ResolvedCosmeticSlots,
  type XpActionMeta,
  type XpActionType,
} from '@/lib/gamification/progression-engine';

export type HubTab = 'overview' | 'tiers' | 'achievements';
export type MascotReaction = 'idle' | 'xp-gain' | 'tier-up' | 'xp-locked' | 'pix-thanks';

export interface FloatingXpPill {
  id: string;
  amount: number;
  x: number;
  y: number;
  symbolUrl: string;
  celebrationRank: 0 | 1 | 2;
}

export interface TierUpNotice {
  fromIndex: number;
  toIndex: number;
}

export interface ProgressionToast {
  id: string;
  text: string;
}

interface ProgressionContextValue {
  state: ProgressionState;
  activeTierIndex: number;
  isXpLocked: boolean;
  levelInfo: LevelAndSublevelInfo;
  cosmeticSlots: ResolvedCosmeticSlots;
  mascotReaction: MascotReaction;
  xpPulseTick: number;
  floatingPills: FloatingXpPill[];
  toasts: ProgressionToast[];
  isHubOpen: boolean;
  hubTab: HubTab;
  pendingTierUp: TierUpNotice | null;
  pixDismissed: boolean;
  pushToast: (text: string) => void;
  openHub: (tab?: HubTab, triggerEl?: HTMLElement | null) => void;
  closeHub: () => void;
  setHubTab: (tab: HubTab) => void;
  recordAction: (
    action: XpActionType,
    meta?: XpActionMeta,
    anchor?: { x: number; y: number }
  ) => void;
  setPalette: (paletteId: PaletteId) => void;
  pinTier: (tierIndex: number) => void;
  resumeXpProgression: () => void;
  toggleAchievementCosmetic: (achievementId: AchievementId) => void;
  toggleCursorFx: () => void;
  toggleGuildSupporter: () => void;
  dismissTierUp: () => void;
  notifyPixThanks: () => void;
  dismissPixCard: () => void;
  reopenPixCard: () => void;
}

const STORAGE_PROGRESSION_KEY = 'camis_buildpost_progression_v1';
const STORAGE_PIX_DISMISSED_KEY = 'camis_buildpost_pix_dismissed_at';
const PIX_DISMISS_DURATION_MS = 7 * 24 * 60 * 60 * 1000;

const ProgressionContext = createContext<ProgressionContextValue | null>(null);

function saveProgressionToStorage(next: ProgressionState): void {
  try {
    window.localStorage.setItem(STORAGE_PROGRESSION_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota or private mode restrictions
  }
}

export function ProgressionProvider({ children }: { children: React.ReactNode }) {
  const { theme, t, triggerSfx } = useAppPreferences();
  const [state, setState] = useState<ProgressionState>(() =>
    createInitialProgressionState('solar-orange')
  );
  const [hydrated, setHydrated] = useState(false);
  const [isHubOpen, setIsHubOpen] = useState(false);
  const [hubTab, setHubTab] = useState<HubTab>('overview');
  const [pendingTierUp, setPendingTierUp] = useState<TierUpNotice | null>(null);
  const [mascotReaction, setMascotReaction] = useState<MascotReaction>('idle');
  const [xpPulseTick, setXpPulseTick] = useState(0);
  const [floatingPills, setFloatingPills] = useState<FloatingXpPill[]>([]);
  const [toasts, setToasts] = useState<ProgressionToast[]>([]);
  const [pixDismissed, setPixDismissed] = useState(false);

  const hubReturnFocusRef = useRef<HTMLElement | null>(null);
  const reactionTimeoutRef = useRef<number | null>(null);

  useEffect(() => {
    queueMicrotask(() => {
      try {
        const raw = window.localStorage.getItem(STORAGE_PROGRESSION_KEY);
        if (raw) {
          setState(parseProgressionState(raw, 'solar-orange'));
        }
        const dismissedRaw = window.localStorage.getItem(STORAGE_PIX_DISMISSED_KEY);
        if (dismissedRaw) {
          const ts = Number(dismissedRaw);
          if (Number.isFinite(ts) && Date.now() - ts < PIX_DISMISS_DURATION_MS) {
            setPixDismissed(true);
          } else {
            window.localStorage.removeItem(STORAGE_PIX_DISMISSED_KEY);
          }
        }
      } catch {
        // Ignore storage errors
      } finally {
        setHydrated(true);
      }
    });
  }, []);

  const activeTierIndex = useMemo(
    () => getActiveTierIndex(state.xp, state.pinnedTierIndex),
    [state.xp, state.pinnedTierIndex]
  );

  const isXpLocked = useMemo(
    () => isXpProgressionLocked(state.xp, state.pinnedTierIndex),
    [state.xp, state.pinnedTierIndex]
  );

  const levelInfo = useMemo(() => computeLevelAndSublevel(state.xp), [state.xp]);
  const cosmeticSlots = useMemo(() => resolveCosmeticSlots(state), [state]);

  // Apply palette, theme, tier & fx attributes/variables to root elements
  useEffect(() => {
    const root = document.documentElement;
    const body = document.body;
    const pal = GAMIFICATION_PALETTES[state.palette] ?? GAMIFICATION_PALETTES['solar-orange'];
    const mode = theme === 'dark' ? pal.dark : pal.light;
    const tierOverride = pal.tiers[activeTierIndex] ?? TIERS[activeTierIndex];

    root.dataset.theme = theme;
    root.dataset.palette = pal.id;
    root.dataset.fxScope = 'global-t0';
    root.dataset.motionProfile = 'balanced';
    root.dataset.cursorFx = String(state.cursorFx);
    root.dataset.tier = String(activeTierIndex);
    body.dataset.tier = String(activeTierIndex);

    root.style.setProperty('--accent', mode.accent);
    root.style.setProperty('--accent-strong', mode.accentStrong);
    root.style.setProperty('--accent-soft', mode.accentSoft);
    root.style.setProperty('--accent-fg', mode.accentFg);
    root.style.setProperty('--palette-ink', mode.ink);
    root.style.setProperty('--palette-badge-1', mode.badge1);
    root.style.setProperty('--palette-badge-2', mode.badge2);
    root.style.setProperty('--palette-badge-fg', mode.badgeFg);
    root.style.setProperty('--foil-1', mode.foil[0]);
    root.style.setProperty('--foil-2', mode.foil[1]);
    root.style.setProperty('--foil-3', mode.foil[2]);
    root.style.setProperty('--palette-supernova-border', pal.supernovaBorder);
    root.style.setProperty('--palette-supernova-conic', pal.supernovaConic);

    root.style.setProperty('--tier-primary', tierOverride.colors[0]);
    root.style.setProperty('--tier-secondary', tierOverride.colors[1]);
    root.style.setProperty('--tier-tertiary', tierOverride.colors[2]);
    root.style.setProperty('--tier-spark', tierOverride.spark);
    root.style.setProperty('--tier-glow', tierOverride.glow);
    root.style.setProperty('--tier-glow-strong', tierOverride.glowStrong);
  }, [theme, state.palette, state.cursorFx, activeTierIndex]);

  // Persist state after hydration
  useEffect(() => {
    if (!hydrated) return;
    saveProgressionToStorage(state);
  }, [state, hydrated]);

  const setTemporaryReaction = useCallback((reaction: MascotReaction, durationMs = 2600) => {
    setMascotReaction(reaction);
    if (reactionTimeoutRef.current !== null) {
      window.clearTimeout(reactionTimeoutRef.current);
    }
    reactionTimeoutRef.current = window.setTimeout(() => {
      setMascotReaction('idle');
    }, durationMs);
  }, []);

  const pushToast = useCallback((text: string) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev, { id, text }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 3200);
  }, []);

  const spawnFloatingXp = useCallback(
    (amount: number, anchor?: { x: number; y: number }, celebrationRank: 0 | 1 | 2 = 0) => {
      if (typeof window === 'undefined' || amount <= 0) return;
      const pal = GAMIFICATION_PALETTES[state.palette] ?? GAMIFICATION_PALETTES['solar-orange'];
      const tierDef = pal.tiers[activeTierIndex] ?? TIERS[activeTierIndex];
      const symbolUrl = theme === 'dark' ? tierDef.symbolDark : tierDef.symbol;
      const x = anchor?.x ?? Math.round(window.innerWidth * 0.5);
      const y = anchor?.y ?? Math.round(window.innerHeight * 0.36);
      const id = `xp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

      setFloatingPills((prev) => [...prev.slice(-4), { id, amount, x, y, symbolUrl, celebrationRank }]);
      window.setTimeout(() => {
        setFloatingPills((prev) => prev.filter((p) => p.id !== id));
      }, 1100);
    },
    [state.palette, activeTierIndex, theme]
  );

  const openHub = useCallback((tab: HubTab = 'overview', triggerEl?: HTMLElement | null) => {
    if (triggerEl) {
      hubReturnFocusRef.current = triggerEl;
    } else if (document.activeElement instanceof HTMLElement) {
      hubReturnFocusRef.current = document.activeElement;
    }
    setHubTab(tab);
    setIsHubOpen(true);
    triggerSfx('clique');
  }, [triggerSfx]);

  const closeHub = useCallback(() => {
    setIsHubOpen(false);
    triggerSfx('clique');
    const el = hubReturnFocusRef.current;
    if (el && typeof el.focus === 'function') {
      window.requestAnimationFrame(() => el.focus());
    }
  }, [triggerSfx]);

  const recordAction = useCallback(
    (action: XpActionType, meta?: XpActionMeta, anchor?: { x: number; y: number }) => {
      setState((prev) => {
        const result = awardActionXp(prev, action, meta);
        if (result.locked) {
          setTemporaryReaction('xp-locked', 3000);
          return prev;
        }
        if (result.gainedXp <= 0) {
          return result.state;
        }

        const nextSlots = resolveCosmeticSlots(result.state);
        const celRank = nextSlots.celebration?.rank ?? 0;

        queueMicrotask(() => {
          setXpPulseTick((n) => n + 1);
          spawnFloatingXp(result.gainedXp, anchor, celRank);

          if (result.tierUp) {
            setTemporaryReaction('tier-up', 3500);
            setPendingTierUp(result.tierUp);
            triggerSfx('level_up');
          } else {
            setTemporaryReaction('xp-gain', 2400);
            triggerSfx('xp');
          }

          if (result.newlyUnlockedAchievements.length > 0) {
            triggerSfx('conquista');
            for (const ach of result.newlyUnlockedAchievements) {
              const achTitle = t.gamification.achievements.items[ach.id].title;
              pushToast(
                t.gamification.achievements.unlockedToast.replace('{title}', achTitle)
              );
            }
          }
        });

        return result.state;
      });
    },
    [pushToast, setTemporaryReaction, spawnFloatingXp, t.gamification.achievements, triggerSfx]
  );

  const setPalette = useCallback(
    (paletteId: PaletteId) => {
      setState((prev) => {
        const next = applyPaletteSwitch(prev, paletteId);
        if (next === prev) return prev;
        const name = t.gamification.palettes.names[paletteId];
        queueMicrotask(() => {
          triggerSfx('clique');
          pushToast(t.gamification.palettes.changedToast.replace('{name}', name));
        });
        return next;
      });
    },
    [pushToast, t.gamification.palettes, triggerSfx]
  );

  const pinTier = useCallback(
    (tierIndex: number) => {
      setState((prev) => {
        const unlocked = computeLevelAndSublevel(prev.xp).unlockedTierIndex;
        if (tierIndex > unlocked || tierIndex < 0) return prev;
        const nextPinned = tierIndex === unlocked ? null : tierIndex;
        queueMicrotask(() => {
          triggerSfx('clique');
          if (nextPinned !== null) {
            setTemporaryReaction('xp-locked', 2600);
          } else {
            setTemporaryReaction('idle', 500);
          }
        });
        return { ...prev, pinnedTierIndex: nextPinned };
      });
    },
    [setTemporaryReaction, triggerSfx]
  );

  const resumeXpProgression = useCallback(() => {
    setState((prev) => ({ ...prev, pinnedTierIndex: null }));
    setTemporaryReaction('idle', 500);
    triggerSfx('toggle_on');
  }, [setTemporaryReaction, triggerSfx]);

  const toggleAchievementCosmetic = useCallback(
    (achievementId: AchievementId) => {
      setState((prev) => toggleAchievementCosmeticState(prev, achievementId));
      triggerSfx('clique');
    },
    [triggerSfx]
  );

  const toggleCursorFx = useCallback(() => {
    setState((prev) => {
      const nextVal = !prev.cursorFx;
      queueMicrotask(() => {
        triggerSfx(nextVal ? 'toggle_on' : 'toggle_off');
      });
      return { ...prev, cursorFx: nextVal };
    });
  }, [triggerSfx]);

  const toggleGuildSupporter = useCallback(() => {
    setState((prev) => ({ ...prev, guildSupporter: !prev.guildSupporter }));
    triggerSfx('clique');
  }, [triggerSfx]);

  const dismissTierUp = useCallback(() => {
    setPendingTierUp(null);
    triggerSfx('clique');
  }, [triggerSfx]);

  const notifyPixThanks = useCallback(() => {
    setTemporaryReaction('pix-thanks', 3500);
    triggerSfx('moeda');
  }, [setTemporaryReaction, triggerSfx]);

  const dismissPixCard = useCallback(() => {
    setPixDismissed(true);
    triggerSfx('clique');
    try {
      window.localStorage.setItem(STORAGE_PIX_DISMISSED_KEY, String(Date.now()));
    } catch {
      // ignore
    }
  }, [triggerSfx]);

  const reopenPixCard = useCallback(() => {
    setPixDismissed(false);
    triggerSfx('clique');
    try {
      window.localStorage.removeItem(STORAGE_PIX_DISMISSED_KEY);
    } catch {
      // ignore
    }
    window.requestAnimationFrame(() => {
      document.getElementById('guild-support')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    });
  }, [triggerSfx]);

  return (
    <ProgressionContext.Provider
      value={{
        state,
        activeTierIndex,
        isXpLocked,
        levelInfo,
        cosmeticSlots,
        mascotReaction,
        xpPulseTick,
        floatingPills,
        toasts,
        isHubOpen,
        hubTab,
        pendingTierUp,
        pixDismissed,
        pushToast,
        openHub,
        closeHub,
        setHubTab,
        recordAction,
        setPalette,
        pinTier,
        resumeXpProgression,
        toggleAchievementCosmetic,
        toggleCursorFx,
        toggleGuildSupporter,
        dismissTierUp,
        notifyPixThanks,
        dismissPixCard,
        reopenPixCard,
      }}
    >
      {children}
    </ProgressionContext.Provider>
  );
}

export function useProgression(): ProgressionContextValue {
  const ctx = useContext(ProgressionContext);
  if (!ctx) {
    throw new Error('useProgression must be used within ProgressionProvider');
  }
  return ctx;
}
