'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowRight, Sparkles, X } from 'lucide-react';
import { useAppPreferences } from '@/contexts/AppPreferencesContext';
import { useProgression } from '@/contexts/ProgressionContext';
import { TIERS } from '@/lib/gamification/progression-engine';
import { MascotSvg } from './MascotSvg';

/**
 * Accessible Tier-Up Celebration Modal comparing Before -> After stages.
 * Places optional Guild Support hint strictly AFTER the primary Continue button.
 */
export function TierUpModal() {
  const { t } = useAppPreferences();
  const { pendingTierUp, dismissTierUp, reopenPixCard } = useProgression();
  const [isClosing, setIsClosing] = useState(false);
  const closeTimerRef = useRef<number | null>(null);

  const requestDismiss = useCallback(
    (afterDismiss?: () => void) => {
      if (isClosing) return;
      const reduced =
        typeof window !== 'undefined' &&
        typeof window.matchMedia === 'function' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (reduced) {
        dismissTierUp();
        afterDismiss?.();
        return;
      }
      setIsClosing(true);
      closeTimerRef.current = window.setTimeout(() => {
        closeTimerRef.current = null;
        setIsClosing(false);
        dismissTierUp();
        afterDismiss?.();
      }, 160);
    },
    [isClosing, dismissTierUp]
  );

  useEffect(() => {
    return () => {
      if (closeTimerRef.current !== null) {
        window.clearTimeout(closeTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!pendingTierUp) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        requestDismiss();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [pendingTierUp, requestDismiss]);

  if (!pendingTierUp) return null;

  const newTier = TIERS[pendingTierUp.toIndex];
  const newTierName = t.gamification.tiers.names[newTier.id];
  const layerKey = `layer${pendingTierUp.toIndex}` as keyof typeof t.gamification.tiers.layers;

  return (
    <div
      className={`camis-modal-backdrop fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-sm ${
        isClosing ? 'is-closing' : ''
      }`}
      onClick={(e) => {
        if (e.target === e.currentTarget) requestDismiss();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="camis-tier-up-title"
        className={`camis-surface-card camis-modal-panel camis-modal-panel--ceremony relative w-full max-w-md rounded-3xl p-6 text-center shadow-2xl ${
          isClosing ? 'is-closing' : ''
        }`}
      >
        <button
          type="button"
          onClick={() => requestDismiss()}
          aria-label={t.gamification.hub.closeLabel}
          className="absolute right-4 top-4 flex h-10 w-10 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
        >
          <X className="h-4 w-4" />
        </button>

        <p
          className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-extrabold uppercase tracking-widest"
          style={{
            backgroundColor: 'var(--accent-soft)',
            color: 'var(--palette-ink)',
          }}
        >
          <Sparkles className="h-3.5 w-3.5" />
          {t.gamification.tierUpModal.kicker}
        </p>

        <h2
          id="camis-tier-up-title"
          className="tier-foil-title mt-3 font-display text-2xl"
        >
          {t.gamification.tierUpModal.title.replace('{tier}', newTierName)}
        </h2>

        {/* Before -> After Comparison */}
        <div className="my-5 flex items-center justify-center gap-4">
          <div className="flex flex-col items-center gap-1 opacity-70">
            <MascotSvg stage={pendingTierUp.fromIndex} size={52} />
            <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
              {t.gamification.tierUpModal.beforeLabel}
            </span>
          </div>

          <ArrowRight className="h-5 w-5" style={{ color: 'var(--palette-ink)' }} />

          <div className="flex flex-col items-center gap-1">
            <MascotSvg stage={pendingTierUp.toIndex} size={68} auraRank={1} />
            <span
              className="text-xs font-extrabold"
              style={{ color: 'var(--palette-ink)' }}
            >
              {t.gamification.tierUpModal.afterLabel}
            </span>
          </div>
        </div>

        <div className="camis-subcard rounded-2xl p-3 text-xs">
          <p className="font-bold text-slate-500 dark:text-slate-400">
            {t.gamification.tierUpModal.unlockedLayerLabel}
          </p>
          <p className="mt-0.5 font-extrabold text-slate-900 dark:text-white">
            {t.gamification.tiers.layers[layerKey]}
          </p>
        </div>

        <button
          type="button"
          onClick={() => requestDismiss()}
          className="mt-5 inline-flex min-h-[44px] w-full items-center justify-center rounded-full px-6 py-3 text-sm font-extrabold shadow-md transition"
          style={{
            backgroundColor: 'var(--accent)',
            color: 'var(--accent-fg)',
          }}
        >
          {t.gamification.tierUpModal.continueButton}
        </button>

        {/* Subtle optional Guild Support link strictly AFTER primary Continue button */}
        <p className="mt-3 text-[11px] font-medium text-slate-500 dark:text-slate-400">
          {t.gamification.tierUpModal.guildHint}{' '}
          <button
            type="button"
            onClick={() => requestDismiss(reopenPixCard)}
            className="font-bold underline underline-offset-2"
            style={{ color: 'var(--palette-ink)' }}
          >
            {t.gamification.tierUpModal.guildLink}
          </button>
        </p>
      </div>
    </div>
  );
}
