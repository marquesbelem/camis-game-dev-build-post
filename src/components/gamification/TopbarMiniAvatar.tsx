'use client';

import React from 'react';
import { Lock } from 'lucide-react';
import { useAppPreferences } from '@/contexts/AppPreferencesContext';
import { useProgression } from '@/contexts/ProgressionContext';
import { MascotSvg } from './MascotSvg';

/**
 * Compact Mini-Avatar HUD Pill placed at the right end of HeaderBar.
 * Opens the centered Player Hub modal on click.
 */
export function TopbarMiniAvatar() {
  const { t } = useAppPreferences();
  const {
    activeTierIndex,
    levelInfo,
    isXpLocked,
    cosmeticSlots,
    xpPulseTick,
    isHubOpen,
    openHub,
  } = useProgression();

  const levelLabel = t.gamification.hud.level.replace('{level}', String(levelInfo.level));
  const auraRank = cosmeticSlots.aura?.rank ?? 0;

  return (
    <button
      key={xpPulseTick > 0 ? `pulse-${xpPulseTick}` : 'idle'}
      type="button"
      onClick={(e) => openHub('overview', e.currentTarget)}
      aria-haspopup="dialog"
      aria-expanded={isHubOpen}
      aria-label={`${t.gamification.hud.openHub} (${levelLabel})`}
      title={t.gamification.hud.openHub}
      className={`camis-topbar-avatar group relative inline-flex min-h-[44px] items-center gap-2 rounded-full border border-orange-200/80 bg-white/95 py-1 pl-1.5 pr-3 text-left shadow-sm transition dark:border-slate-700 dark:bg-slate-900/95 ${
        xpPulseTick > 0 ? 'camis-hud-pulse' : ''
      }`}
      style={{
        boxShadow: '0 2px 12px var(--tier-glow)',
      }}
    >
      {/* Ring frame around Mascot */}
      <span
        className="relative flex h-8 w-8 shrink-0 items-center justify-center rounded-full p-[2px]"
        style={{
          background:
            activeTierIndex === 5
              ? 'var(--palette-supernova-conic)'
              : 'linear-gradient(135deg, var(--tier-primary), var(--tier-secondary), var(--tier-tertiary))',
        }}
      >
        <span className="flex h-full w-full items-center justify-center rounded-full bg-white dark:bg-slate-950">
          <MascotSvg stage={activeTierIndex} size={24} auraRank={auraRank} />
        </span>
      </span>

      {/* Level + micro XP progress bar (bar collapses on narrow mobile < 640px) */}
      <div className="flex flex-col leading-none">
        <div className="flex items-center gap-1">
          <span
            className="text-xs font-extrabold tracking-tight"
            style={{ color: 'var(--palette-ink)' }}
          >
            {levelLabel}
          </span>
          {isXpLocked && (
            <Lock
              className="h-3 w-3 text-amber-600 dark:text-amber-400"
              aria-label={t.gamification.hud.lockedBadge}
            />
          )}
        </div>

        <div className="mt-1 hidden h-1.5 w-14 overflow-hidden rounded-full bg-slate-200 sm:block dark:bg-slate-800">
          <div
            className="h-full rounded-full transition-all duration-300"
            style={{
              width: `${Math.max(8, levelInfo.tierProgressPct)}%`,
              background:
                'linear-gradient(90deg, var(--tier-primary), var(--tier-secondary), var(--tier-spark))',
            }}
          />
        </div>
      </div>
    </button>
  );
}
