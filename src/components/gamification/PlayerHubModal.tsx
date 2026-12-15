'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Award,
  Check,
  ChevronDown,
  ChevronUp,
  Flame,
  Lock,
  MousePointerClick,
  ShieldCheck,
  Sparkles,
  Star,
  Unlock,
  X,
} from 'lucide-react';
import { useAppPreferences } from '@/contexts/AppPreferencesContext';
import { useProgression } from '@/contexts/ProgressionContext';
import {
  ACHIEVEMENTS,
  GAMIFICATION_PALETTES,
  PALETTE_ORDER,
  TIERS,
  getAchievementMetricValue,
  isAchievementUnlocked,
} from '@/lib/gamification/progression-engine';
import { MascotSvg } from './MascotSvg';
import { runViewTransition } from '@/lib/motion/view-transition';

/**
 * Centered Player Hub Popup Modal (simplified format).
 * Starts closed by default; opens from TopbarMiniAvatar with 3 clean tabs:
 * 1. Avatar & XP (compact card + collapsible Details drawer + Next-Tier Preview + Palette Switcher)
 * 2. 6 Tiers (visual trail with clickable tier pinning & XP lock banner)
 * 3. Conquistas (8 achievements across 4 cosmetic slots with individual aria-pressed toggles + symbolic Guild Supporter)
 */
export function PlayerHubModal() {
  const { theme, t } = useAppPreferences();
  const {
    state,
    activeTierIndex,
    isXpLocked,
    levelInfo,
    cosmeticSlots,
    mascotReaction,
    isHubOpen,
    hubTab,
    setHubTab,
    closeHub,
    setPalette,
    pinTier,
    resumeXpProgression,
    toggleAchievementCosmetic,
    toggleCursorFx,
    toggleGuildSupporter,
  } = useProgression();

  const [detailsExpanded, setDetailsExpanded] = useState(false);
  const [isClosing, setIsClosing] = useState(false);
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);
  const closeTimerRef = useRef<number | null>(null);

  const requestClose = useCallback(() => {
    if (isClosing) return;
    const reduced =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) {
      closeHub();
      return;
    }
    setIsClosing(true);
    closeTimerRef.current = window.setTimeout(() => {
      closeTimerRef.current = null;
      setIsClosing(false);
      closeHub();
    }, 160);
  }, [isClosing, closeHub]);

  useEffect(() => {
    return () => {
      if (closeTimerRef.current !== null) {
        window.clearTimeout(closeTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!isHubOpen) return;
    closeBtnRef.current?.focus();

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        requestClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isHubOpen, requestClose]);

  if (!isHubOpen) return null;

  const activeTierDef = TIERS[activeTierIndex];
  const unlockedTierDef = TIERS[levelInfo.unlockedTierIndex];
  const nextTierDef = TIERS[levelInfo.unlockedTierIndex + 1] ?? null;
  const activePalette = GAMIFICATION_PALETTES[state.palette];
  const activeTierSymbol =
    theme === 'dark'
      ? activePalette.tiers[activeTierIndex].symbolDark
      : activePalette.tiers[activeTierIndex].symbol;

  const speechText =
    mascotReaction === 'xp-gain'
      ? t.gamification.mascotSpeech.xpGain
      : mascotReaction === 'tier-up'
        ? t.gamification.mascotSpeech.tierUp
        : mascotReaction === 'xp-locked' || isXpLocked
          ? t.gamification.mascotSpeech.xpLocked
          : mascotReaction === 'pix-thanks'
            ? t.gamification.mascotSpeech.pixThanks
            : t.gamification.mascotSpeech.idle;

  const honorTitle = cosmeticSlots.title
    ? t.gamification.achievements.items[cosmeticSlots.title.id].honorTitle
    : '';

  const slotsOrder = ['title', 'aura', 'crest', 'celebration'] as const;

  return (
    <div
      className={`camis-modal-backdrop fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-3 backdrop-blur-sm sm:p-5 ${
        isClosing ? 'is-closing' : ''
      }`}
      onClick={(e) => {
        if (e.target === e.currentTarget) requestClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="camis-player-hub-title"
        className={`camis-surface-card camis-modal-panel relative flex max-h-[88vh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl shadow-2xl ${
          isClosing ? 'is-closing' : ''
        }`}
        style={{
          paddingBottom: 'env(safe-area-inset-bottom, 0px)',
        }}
      >
        {/* Modal Header */}
        <div className="flex items-start justify-between gap-3 border-b border-slate-200/80 px-5 py-4 sm:px-6 dark:border-slate-800">
          <div>
            <p
              className="text-[11px] font-extrabold uppercase tracking-widest"
              style={{ color: 'var(--palette-ink)' }}
            >
              {t.gamification.hub.kicker}
            </p>
            <h2
              id="camis-player-hub-title"
              className="tier-foil-title font-display text-lg sm:text-xl"
            >
              {t.gamification.hub.title}
            </h2>
          </div>

          <button
            ref={closeBtnRef}
            type="button"
            onClick={requestClose}
            aria-label={t.gamification.hub.closeLabel}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div
          role="tablist"
          aria-label={t.gamification.hub.title}
          className="flex items-center gap-2 border-b border-slate-200/70 px-5 py-3 sm:px-6 dark:border-slate-800"
        >
          {(
            [
              ['overview', t.gamification.hub.tabOverview],
              ['tiers', t.gamification.hub.tabTiers],
              ['achievements', t.gamification.hub.tabAchievements],
            ] as const
          ).map(([tabKey, label]) => {
            const selected = hubTab === tabKey;
            return (
              <button
                key={tabKey}
                role="tab"
                type="button"
                aria-selected={selected}
                onClick={() => runViewTransition(() => setHubTab(tabKey))}
                className={`min-h-[44px] rounded-full px-4 py-2 text-xs font-extrabold transition ${
                  selected
                    ? 'shadow-sm'
                    : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800'
                }`}
                style={
                  selected
                    ? {
                        backgroundColor: 'var(--accent)',
                        color: 'var(--accent-fg)',
                      }
                    : undefined
                }
              >
                {label}
              </button>
            );
          })}
        </div>

        {/* Scrollable Content */}
        <div className="camis-vt-hub-panel flex-1 space-y-5 overflow-y-auto px-5 py-5 sm:px-6">
          {/* XP Lock Warning Banner (visible across tabs when pinned to earlier tier) */}
          {isXpLocked && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs font-bold text-amber-900 dark:border-amber-500/40 dark:bg-amber-950/50 dark:text-amber-200">
              <div className="flex items-center gap-2">
                <Lock className="h-4 w-4 shrink-0" />
                <span>
                  {t.gamification.tiers.xpLocked.replace(
                    '{tier}',
                    t.gamification.tiers.names[activeTierDef.id]
                  )}
                </span>
              </div>
              <button
                type="button"
                onClick={resumeXpProgression}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-extrabold transition"
                style={{
                  backgroundColor: 'var(--accent)',
                  color: 'var(--accent-fg)',
                }}
              >
                <Unlock className="h-3.5 w-3.5" />
                <span>{t.gamification.tiers.resumeXp}</span>
              </button>
            </div>
          )}

          {/* TAB 1: Avatar & XP (Simplified Card + Collapsible Details + Palette Switcher) */}
          {hubTab === 'overview' && (
            <div className="space-y-4">
              <div className="camis-subcard rounded-2xl p-4 sm:p-5">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
                  {/* Avatar Ring */}
                  <div className="relative flex shrink-0 items-center justify-center self-start sm:self-center">
                    <div
                      className="flex h-20 w-20 items-center justify-center rounded-full p-[3px] shadow-md"
                      style={{
                        background:
                          activeTierIndex === 5
                            ? 'var(--palette-supernova-conic)'
                            : 'linear-gradient(135deg, var(--tier-primary), var(--tier-secondary), var(--tier-tertiary))',
                        boxShadow: '0 6px 20px var(--tier-glow)',
                      }}
                    >
                      <div className="flex h-full w-full items-center justify-center rounded-full bg-white dark:bg-slate-950">
                        <MascotSvg
                          stage={activeTierIndex}
                          size={58}
                          auraRank={cosmeticSlots.aura?.rank ?? 0}
                        />
                      </div>
                    </div>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={activeTierSymbol}
                      alt=""
                      width={24}
                      height={24}
                      aria-hidden="true"
                      className="absolute -bottom-1 -right-1 h-6 w-6 rounded-full bg-white p-0.5 shadow dark:bg-slate-900"
                    />
                  </div>

                  {/* Core Info */}
                  <div className="min-w-0 flex-1 space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="tier-foil-title font-display text-lg">
                        {t.gamification.tiers.names[activeTierDef.id]} ·{' '}
                        {t.gamification.hud.level.replace('{level}', String(levelInfo.level))}
                      </span>

                      <span
                        className="rounded-full px-3 py-0.5 text-xs font-extrabold"
                        style={{
                          background:
                            'linear-gradient(135deg, var(--palette-badge-1), var(--palette-badge-2))',
                          color: 'var(--palette-badge-fg)',
                        }}
                      >
                        {state.xp} XP
                      </span>

                      {levelInfo.prestigeStars > 0 && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-extrabold text-amber-900 dark:bg-amber-950/70 dark:text-amber-300">
                          <Star className="h-3 w-3 fill-current" />
                          {t.gamification.tiers.prestige.replace(
                            '{count}',
                            String(levelInfo.prestigeStars)
                          )}
                        </span>
                      )}

                      {honorTitle && (
                        <span
                          className="rounded-full border px-2.5 py-0.5 text-[11px] font-bold"
                          style={{
                            borderColor: 'var(--tier-primary)',
                            color: 'var(--palette-ink)',
                          }}
                        >
                          {honorTitle}
                        </span>
                      )}

                      {state.guildSupporter && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-purple-100 px-2.5 py-0.5 text-[11px] font-bold text-purple-800 dark:bg-purple-950/60 dark:text-purple-300">
                          <ShieldCheck className="h-3 w-3" />
                          {t.gamification.achievements.supporterBadge.title}
                        </span>
                      )}
                    </div>

                    <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                      “{speechText}”
                    </p>

                    {/* XP Bar + Next Tier Inline Preview */}
                    <div className="space-y-1.5 pt-1">
                      <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                        <div
                          className="camis-gpu-bar-fill"
                          style={{
                            transform: `translate3d(-${100 - Math.min(100, Math.max(4, levelInfo.tierProgressPct))}%, 0, 0)`,
                            background:
                              'linear-gradient(90deg, var(--tier-primary), var(--tier-secondary), var(--tier-spark))',
                          }}
                        />
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-bold text-slate-500 dark:text-slate-400">
                        <span>
                          {nextTierDef
                            ? t.gamification.tiers.nextPreview
                                .replace('{xp}', String(levelInfo.xpToNextTier))
                                .replace('{tier}', t.gamification.tiers.names[nextTierDef.id])
                            : t.gamification.tiers.nextMaxTitle.replace(
                                '{count}',
                                String(levelInfo.prestigeStars + 1)
                              )}
                        </span>

                        <span className="inline-flex items-center gap-1">
                          <Flame className="h-3.5 w-3.5 text-orange-500" />
                          {t.gamification.hub.streakLabel.replace(
                            '{days}',
                            String(state.streakDays)
                          )}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Collapsible Details Drawer (collapsed by default in simplified mode) */}
                <div className="mt-4 border-t border-slate-200/70 pt-3 dark:border-slate-800">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => setDetailsExpanded((v) => !v)}
                      aria-expanded={detailsExpanded}
                      className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-bold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                    >
                      <span>
                        {detailsExpanded
                          ? t.gamification.hub.detailsHide
                          : t.gamification.hub.detailsShow}
                      </span>
                      {detailsExpanded ? (
                        <ChevronUp className="h-3.5 w-3.5" />
                      ) : (
                        <ChevronDown className="h-3.5 w-3.5" />
                      )}
                    </button>

                    <button
                      type="button"
                      aria-pressed={state.cursorFx}
                      onClick={toggleCursorFx}
                      className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold transition ${
                        state.cursorFx
                          ? 'border-transparent'
                          : 'border-slate-200 bg-white text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-400'
                      }`}
                      style={
                        state.cursorFx
                          ? {
                              backgroundColor: 'var(--accent-soft)',
                              color: 'var(--palette-ink)',
                              borderColor: 'var(--accent)',
                            }
                          : undefined
                      }
                    >
                      <MousePointerClick className="h-3.5 w-3.5" />
                      <span>
                        {state.cursorFx
                          ? t.gamification.hub.cursorFxOn
                          : t.gamification.hub.cursorFxOff}
                      </span>
                    </button>
                  </div>

                  {detailsExpanded && (
                    <div className="mt-3 grid gap-3 sm:grid-cols-2">
                      <div className="rounded-xl bg-slate-50 p-3 text-xs dark:bg-slate-950/60">
                        <p className="font-extrabold text-slate-800 dark:text-slate-200">
                          {t.gamification.hub.sublevelLabel
                            .replace('{current}', String(levelInfo.subLevel))
                            .replace('{total}', String(levelInfo.totalSubLevels))}
                        </p>
                        <div className="mt-2 flex items-center gap-1.5">
                          {[1, 2, 3, 4].map((dot) => (
                            <span
                              key={dot}
                              className="h-2.5 w-6 rounded-full transition"
                              style={{
                                backgroundColor:
                                  dot <= levelInfo.subLevel
                                    ? 'var(--tier-primary)'
                                    : 'rgba(148, 163, 184, 0.35)',
                              }}
                            />
                          ))}
                        </div>
                        <p className="mt-2 font-semibold text-slate-500 dark:text-slate-400">
                          {t.gamification.hub.activeLayersTitle}:{' '}
                          {t.gamification.tiers.layers[`layer${activeTierIndex}` as keyof typeof t.gamification.tiers.layers]}
                        </p>
                      </div>

                      <div className="rounded-xl bg-slate-50 p-3 text-xs dark:bg-slate-950/60">
                        <p className="font-extrabold text-slate-800 dark:text-slate-200">
                          {t.gamification.hub.xpSourcesTitle}
                        </p>
                        <ul className="mt-1.5 space-y-1 text-[11px] font-medium text-slate-600 dark:text-slate-300">
                          <li>• {t.gamification.hub.xpSources.analyzeRepo}</li>
                          <li>• {t.gamification.hub.xpSources.switchAngle}</li>
                          <li>• {t.gamification.hub.xpSources.copyPost}</li>
                          <li>• {t.gamification.hub.xpSources.copyImage}</li>
                        </ul>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Runtime Palette Switcher (6 WCAG AA palettes, non-destructive) */}
              <div className="camis-subcard rounded-2xl p-4">
                <p className="mb-2.5 text-xs font-extrabold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                  {t.gamification.palettes.label}
                </p>
                <div
                  role="group"
                  aria-label={t.gamification.palettes.label}
                  className="grid grid-cols-2 gap-2 sm:grid-cols-3"
                >
                  {PALETTE_ORDER.map((pid) => {
                    const pal = GAMIFICATION_PALETTES[pid];
                    const selected = state.palette === pid;
                    return (
                      <button
                        key={pid}
                        type="button"
                        aria-pressed={selected}
                        onClick={() => runViewTransition(() => setPalette(pid))}
                        className={`flex min-h-[44px] items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-bold transition ${
                          selected
                            ? 'shadow-sm'
                            : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200'
                        }`}
                        style={
                          selected
                            ? {
                                borderColor: 'var(--accent)',
                                backgroundColor: 'var(--accent-soft)',
                                color: 'var(--palette-ink)',
                              }
                            : undefined
                        }
                      >
                        <span className="flex -space-x-1" aria-hidden="true">
                          {pal.swatches.map((hex) => (
                            <span
                              key={hex}
                              className="h-3.5 w-3.5 rounded-full border border-white dark:border-slate-900"
                              style={{ backgroundColor: hex }}
                            />
                          ))}
                        </span>
                        <span className="truncate">{t.gamification.palettes.names[pid]}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: 6 Tiers Trail (with clickable visual pinning) */}
          {hubTab === 'tiers' && (
            <div className="grid gap-3 sm:grid-cols-2">
              {TIERS.map((tier, idx) => {
                const isUnlocked = levelInfo.unlockedTierIndex >= tier.index;
                const isActiveVisual = activeTierIndex === tier.index;
                const palTier = activePalette.tiers[tier.index];
                const sym = theme === 'dark' ? palTier.symbolDark : palTier.symbol;

                return (
                  <button
                    key={tier.id}
                    type="button"
                    disabled={!isUnlocked}
                    onClick={() => pinTier(tier.index)}
                    aria-pressed={isActiveVisual}
                    className={`camis-subcard camis-enter-stagger flex flex-col justify-between rounded-2xl p-4 text-left transition ${
                      !isUnlocked ? 'cursor-not-allowed opacity-60 grayscale' : 'cursor-pointer'
                    }`}
                    style={
                      {
                        '--stagger-index': Math.min(idx, 5),
                        ...(isActiveVisual
                          ? {
                              borderColor: palTier.colors[0],
                              boxShadow: `0 0 0 2px ${palTier.colors[1]}, 0 8px 20px ${palTier.glow}`,
                            }
                          : undefined),
                      } as React.CSSProperties
                    }
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <span
                          className="flex h-9 w-9 items-center justify-center rounded-full"
                          style={{
                            background: `linear-gradient(135deg, ${palTier.colors[0]}, ${palTier.colors[1]})`,
                          }}
                        >
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={sym} alt="" width={20} height={20} className="h-5 w-5 object-contain" />
                        </span>
                        <div>
                          <p className="text-sm font-extrabold text-slate-900 dark:text-white">
                            {t.gamification.tiers.names[tier.id]}
                          </p>
                          <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
                            {tier.xp} XP
                          </p>
                        </div>
                      </div>

                      <span
                        className="rounded-full px-2.5 py-0.5 text-[10px] font-extrabold"
                        style={
                          isActiveVisual
                            ? {
                                backgroundColor: 'var(--accent)',
                                color: 'var(--accent-fg)',
                              }
                            : undefined
                        }
                      >
                        {isActiveVisual
                          ? t.gamification.tiers.activeVisual
                          : isUnlocked
                            ? t.gamification.tiers.pinHint
                            : t.gamification.tiers.lockedTier.replace('{xp}', String(tier.xp))}
                      </span>
                    </div>

                    <p className="mt-2.5 text-xs font-medium text-slate-600 dark:text-slate-300">
                      {t.gamification.tiers.descriptions[tier.id]}
                    </p>
                  </button>
                );
              })}

              {unlockedTierDef.index === 5 && (
                <div className="camis-subcard rounded-2xl p-4 sm:col-span-2">
                  <div className="flex items-center gap-2">
                    <Sparkles className="h-4 w-4 text-amber-500" />
                    <p className="text-sm font-extrabold text-slate-900 dark:text-white">
                      {t.gamification.tiers.nextMaxTitle.replace(
                        '{count}',
                        String(levelInfo.prestigeStars + 1)
                      )}
                    </p>
                  </div>
                  <p className="mt-1 text-xs font-medium text-slate-600 dark:text-slate-300">
                    {t.gamification.tiers.nextMaxDesc}
                  </p>
                </div>
              )}
            </div>
          )}

          {/* TAB 3: Conquistas (4 Cosmetic Slots + Symbolic Supporter Badge) */}
          {hubTab === 'achievements' && (
            <div className="space-y-5">
              <p className="text-xs font-medium text-slate-600 dark:text-slate-300">
                {t.gamification.achievements.sectionSubtitle}
              </p>

              {slotsOrder.map((slot) => {
                const slotAchievements = ACHIEVEMENTS.filter((a) => a.slot === slot);
                return (
                  <div key={slot} className="space-y-2">
                    <h3
                      className="text-xs font-extrabold uppercase tracking-wider"
                      style={{ color: 'var(--palette-ink)' }}
                    >
                      {t.gamification.achievements.slots[slot]}
                    </h3>

                    <div className="grid gap-2.5 sm:grid-cols-2">
                      {slotAchievements.map((ach, idx) => {
                        const unlocked = isAchievementUnlocked(state, ach);
                        const isDisabled = state.disabledAchievements.includes(ach.id);
                        const isEquipped = unlocked && !isDisabled;
                        const currentVal = Math.min(
                          ach.goal,
                          getAchievementMetricValue(state, ach.metric)
                        );
                        const achCopy = t.gamification.achievements.items[ach.id];

                        return (
                          <button
                            key={ach.id}
                            type="button"
                            disabled={!unlocked}
                            aria-pressed={unlocked ? isEquipped : undefined}
                            onClick={() => toggleAchievementCosmetic(ach.id)}
                            className={`camis-subcard camis-enter-stagger flex flex-col justify-between rounded-2xl p-3.5 text-left transition ${
                              unlocked
                                ? 'cursor-pointer'
                                : 'cursor-not-allowed opacity-70 grayscale'
                            }`}
                            style={
                              {
                                '--stagger-index': Math.min(idx, 5),
                                ...(isEquipped
                                  ? {
                                      borderColor: 'var(--tier-primary)',
                                      boxShadow: '0 4px 14px var(--tier-glow)',
                                    }
                                  : undefined),
                              } as React.CSSProperties
                            }
                          >
                            <div className="flex items-start gap-3">
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img
                                src={ach.icon}
                                alt=""
                                width={32}
                                height={32}
                                className="h-8 w-8 shrink-0 rounded-xl bg-slate-100 p-1 object-contain dark:bg-slate-800"
                              />
                              <div className="min-w-0 flex-1">
                                <div className="flex items-center justify-between gap-2">
                                  <p className="text-xs font-extrabold text-slate-900 dark:text-white">
                                    {achCopy.title}
                                  </p>
                                  {isEquipped && (
                                    <Check
                                      className="h-3.5 w-3.5 shrink-0"
                                      style={{ color: 'var(--palette-ink)' }}
                                    />
                                  )}
                                </div>
                                <p className="mt-0.5 text-[11px] font-medium text-slate-600 dark:text-slate-300">
                                  {achCopy.desc}
                                </p>
                                <p className="mt-1 text-[11px] font-bold text-slate-500 dark:text-slate-400">
                                  {achCopy.cosmeticDesc}
                                </p>
                              </div>
                            </div>

                            <div className="mt-2.5 flex items-center justify-between border-t border-slate-200/60 pt-2 text-[10px] font-bold dark:border-slate-800">
                              {unlocked ? (
                                <span style={{ color: 'var(--palette-ink)' }}>
                                  {isEquipped
                                    ? t.gamification.achievements.toggleEquip
                                    : t.gamification.achievements.toggleUnequipped}
                                </span>
                              ) : (
                                <span className="text-slate-500 dark:text-slate-400">
                                  {t.gamification.achievements.lockedProgress
                                    .replace('{current}', String(currentVal))
                                    .replace('{goal}', String(ach.goal))}
                                </span>
                              )}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}

              {/* Symbolic Guild Supporter Badge (0 XP, self-declared) */}
              <div className="camis-subcard rounded-2xl p-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <Award className="h-5 w-5 text-purple-600 dark:text-purple-400" />
                    <div>
                      <p className="text-xs font-extrabold text-slate-900 dark:text-white">
                        {t.gamification.achievements.supporterBadge.title}
                      </p>
                      <p className="text-[11px] font-medium text-slate-600 dark:text-slate-300">
                        {t.gamification.achievements.supporterBadge.desc}
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    aria-pressed={state.guildSupporter}
                    onClick={toggleGuildSupporter}
                    className={`min-h-[38px] rounded-full border px-3.5 py-1.5 text-xs font-bold transition ${
                      state.guildSupporter
                        ? 'border-purple-400 bg-purple-100 text-purple-900 dark:border-purple-500 dark:bg-purple-950/60 dark:text-purple-200'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
                    }`}
                  >
                    {state.guildSupporter
                      ? t.gamification.achievements.supporterBadge.activeLabel
                      : t.gamification.achievements.supporterBadge.inactiveLabel}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
