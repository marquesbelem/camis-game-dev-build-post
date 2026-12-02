'use client';

import React from 'react';
import { Moon, Sun, Volume2, VolumeX } from 'lucide-react';
import { useAppPreferences } from '@/contexts/AppPreferencesContext';
import { RepoPostLogo } from './RepoPostLogo';

interface HeaderBarProps {
  onLocaleSwitch: () => void;
}

export function HeaderBar({ onLocaleSwitch }: HeaderBarProps) {
  const { locale, t, theme, soundEnabled, toggleTheme, toggleSound } = useAppPreferences();

  return (
    <header className="sticky top-0 z-30 border-b border-orange-200/80 bg-[#fffbf7]/90 backdrop-blur-md dark:border-slate-800 dark:bg-slate-950/90">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <RepoPostLogo subtitle={t.header.subtitle} brandAlt={t.header.brandAlt} />

        <div className="flex items-center gap-2">
          {/* Toggle Som (desligado por padrão) */}
          <button
            type="button"
            onClick={toggleSound}
            aria-label={soundEnabled ? t.header.soundOnLabel : t.header.soundOffLabel}
            title={soundEnabled ? t.header.soundOnLabel : t.header.soundOffLabel}
            className="flex h-9 w-9 items-center justify-center rounded-full border border-orange-200 bg-white text-slate-700 shadow-sm transition hover:border-orange-400 hover:bg-orange-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-orange-500 dark:hover:bg-slate-800"
          >
            {soundEnabled ? (
              <Volume2 className="h-4 w-4 text-orange-600 dark:text-orange-400" />
            ) : (
              <VolumeX className="h-4 w-4 text-slate-400" />
            )}
          </button>

          {/* Alternador PT | EN */}
          <button
            type="button"
            onClick={onLocaleSwitch}
            aria-label={t.header.langSwitchLabel}
            className="rounded-full border border-orange-200 bg-white px-3 py-1.5 text-xs font-bold tracking-wide text-slate-700 shadow-sm transition hover:border-orange-400 hover:bg-orange-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-orange-500 dark:hover:bg-slate-800"
          >
            <span className={locale === 'pt' ? 'text-orange-600 dark:text-orange-400' : 'opacity-50'}>
              PT
            </span>
            <span className="mx-1 opacity-40">|</span>
            <span className={locale === 'en' ? 'text-orange-600 dark:text-orange-400' : 'opacity-50'}>
              EN
            </span>
          </button>

          {/* Toggle Claro / Escuro */}
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={theme === 'light' ? t.header.themeLightLabel : t.header.themeDarkLabel}
            title={theme === 'light' ? t.header.themeLightLabel : t.header.themeDarkLabel}
            className="flex h-9 w-9 items-center justify-center rounded-full border border-orange-200 bg-white text-slate-700 shadow-sm transition hover:border-orange-400 hover:bg-orange-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-orange-500 dark:hover:bg-slate-800"
          >
            {theme === 'light' ? (
              <Moon className="h-4 w-4 text-slate-700" />
            ) : (
              <Sun className="h-4 w-4 text-amber-300" />
            )}
          </button>
        </div>
      </div>
    </header>
  );
}
