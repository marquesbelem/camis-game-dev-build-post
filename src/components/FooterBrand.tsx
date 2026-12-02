'use client';

import React from 'react';
import { useAppPreferences } from '@/contexts/AppPreferencesContext';

export function FooterBrand() {
  const { t } = useAppPreferences();

  return (
    <footer className="mt-auto border-t border-orange-200/70 bg-white/70 py-5 text-center text-xs font-semibold text-slate-600 dark:border-slate-800 dark:bg-slate-950/70 dark:text-slate-400">
      <div className="mx-auto max-w-6xl px-4">
        {t.footer.prefix}{' '}
        <a
          href="http://cmbelem.vercel.app/"
          target="_blank"
          rel="noopener noreferrer"
          className="font-extrabold text-orange-600 underline decoration-orange-300 underline-offset-4 transition hover:text-orange-700 dark:text-orange-400 dark:hover:text-orange-300"
        >
          {t.footer.brandName}
        </a>
      </div>
    </footer>
  );
}
