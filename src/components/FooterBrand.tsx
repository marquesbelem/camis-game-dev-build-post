'use client';

import React from 'react';
import { useAppPreferences } from '@/contexts/AppPreferencesContext';
import { useProgression } from '@/contexts/ProgressionContext';

export function FooterBrand() {
  const { t } = useAppPreferences();
  const { pixDismissed, reopenPixCard } = useProgression();

  return (
    <footer
      className="mt-auto border-t border-orange-200/70 bg-white/70 py-5 text-center text-xs font-semibold text-slate-600 dark:border-slate-800 dark:bg-slate-950/70 dark:text-slate-400"
      style={{ paddingBottom: 'calc(1.25rem + env(safe-area-inset-bottom, 0px))' }}
    >
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-center gap-x-4 gap-y-2 px-4">
        <span>
          {t.footer.prefix}{' '}
          <a
            href="http://cmbelem.vercel.app/"
            target="_blank"
            rel="noopener noreferrer"
            className="font-extrabold underline underline-offset-4 transition hover:opacity-80"
            style={{ color: 'var(--palette-ink)' }}
          >
            {t.footer.brandName}
          </a>
        </span>

        {pixDismissed && (
          <button
            type="button"
            onClick={reopenPixCard}
            className="rounded-full border border-slate-200 bg-white px-3 py-1 text-[11px] font-bold transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:hover:bg-slate-800"
            style={{ color: 'var(--palette-ink)' }}
          >
            {t.guildSupport.reopenLink}
          </button>
        )}
      </div>
    </footer>
  );
}
