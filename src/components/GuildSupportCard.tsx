'use client';

import React, { useState } from 'react';
import { Check, Copy, HeartHandshake, X } from 'lucide-react';
import { CardCrest } from '@/components/gamification/CardCrest';
import { useAppPreferences } from '@/contexts/AppPreferencesContext';
import { useProgression } from '@/contexts/ProgressionContext';

const OFFICIAL_PIX_KEY = 'camisgamedev@gmail.com';

async function copyTextWithFallback(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fall back to execCommand below
  }

  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.left = '-9999px';
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

/**
 * Ethical voluntary Pix Support card positioned above the official footer.
 * Zero ads, zero paywall, zero XP/perks granted, dismissible for 7 days.
 */
export function GuildSupportCard() {
  const { t } = useAppPreferences();
  const { pixDismissed, dismissPixCard, notifyPixThanks, pushToast } = useProgression();
  const [copied, setCopied] = useState(false);

  if (pixDismissed) return null;

  const handleCopyPix = async () => {
    const ok = await copyTextWithFallback(OFFICIAL_PIX_KEY);
    if (!ok) return;
    setCopied(true);
    notifyPixThanks();
    pushToast(t.guildSupport.copiedToast);
    window.setTimeout(() => {
      setCopied(false);
    }, 2600);
  };

  return (
    <section
      id="guild-support"
      aria-labelledby="guild-support-title"
      className="mx-auto w-full max-w-6xl px-4 pb-6 sm:px-6"
    >
      <div className="camis-surface-card relative overflow-hidden rounded-3xl p-5 sm:p-6">
        <CardCrest />

        <div className="relative z-10 flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div className="max-w-2xl space-y-1.5">
            <div className="flex items-center gap-2">
              <span
                className="inline-flex items-center gap-1.5 rounded-full px-3 py-0.5 text-[11px] font-extrabold uppercase tracking-wider"
                style={{
                  backgroundColor: 'var(--accent-soft)',
                  color: 'var(--palette-ink)',
                }}
              >
                <HeartHandshake className="h-3.5 w-3.5" />
                {t.guildSupport.kicker}
              </span>
            </div>

            <h2
              id="guild-support-title"
              className="tier-foil-title font-display text-lg sm:text-xl"
            >
              {t.guildSupport.title}
            </h2>

            <p className="text-xs font-medium leading-relaxed text-slate-600 sm:text-sm dark:text-slate-300">
              {t.guildSupport.desc}
            </p>

            <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
              {t.guildSupport.noReward}
            </p>
          </div>

          <div className="flex flex-col items-stretch gap-2.5 sm:items-end">
            <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
              {t.guildSupport.pixNote}
            </p>

            <div className="flex flex-wrap items-center gap-2">
              <code className="select-all rounded-full border border-slate-200 bg-slate-50 px-3.5 py-2 font-mono text-xs font-bold text-slate-800 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200">
                {OFFICIAL_PIX_KEY}
              </code>

              <button
                type="button"
                onClick={() => void handleCopyPix()}
                className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-full px-4 py-2 text-xs font-extrabold shadow-sm transition"
                style={
                  copied
                    ? { backgroundColor: '#059669', color: '#FFFFFF' }
                    : { backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }
                }
              >
                {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                <span>
                  {copied ? t.guildSupport.copiedButton : t.guildSupport.copyButton}
                </span>
              </button>

              <button
                type="button"
                onClick={dismissPixCard}
                aria-label={t.guildSupport.dismissButton}
                title={t.guildSupport.dismissButton}
                className="inline-flex min-h-[44px] items-center justify-center gap-1 rounded-full border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-600 transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                <X className="h-3.5 w-3.5" />
                <span className="sm:hidden">{t.guildSupport.dismissButton}</span>
              </button>
            </div>

            <div aria-live="polite" className="sr-only">
              {copied ? t.guildSupport.copiedButton : ''}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
