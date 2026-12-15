'use client';

import React from 'react';
import { Moon, Palette, Sun, Volume2, VolumeX } from 'lucide-react';
import { TopbarMiniAvatar } from '@/components/gamification/TopbarMiniAvatar';
import { useAppPreferences } from '@/contexts/AppPreferencesContext';
import { useProgression } from '@/contexts/ProgressionContext';
import { PALETTE_ORDER, type PaletteId } from '@/lib/gamification/progression-engine';
import { runViewTransition } from '@/lib/motion/view-transition';
import { RepoPostLogo } from './RepoPostLogo';

interface HeaderBarProps {
  onLocaleSwitch: () => void;
}

export function HeaderBar({ onLocaleSwitch }: HeaderBarProps) {
  const { locale, t, theme, soundEnabled, toggleTheme, toggleSound } = useAppPreferences();
  const { state, setPalette } = useProgression();

  return (
    <header className="sticky top-0 z-30 border-b border-orange-200/80 bg-[#fffbf7]/90 backdrop-blur-md dark:border-slate-800 dark:bg-slate-950/90">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-3 py-2.5 sm:px-6 sm:py-3">
        <RepoPostLogo subtitle={t.header.subtitle} brandAlt={t.header.brandAlt} />

        <div
          className="camis-no-scrollbar -my-1 flex items-center gap-1.5 overflow-x-auto overflow-y-hidden py-1 sm:my-0 sm:gap-2 sm:overflow-visible sm:py-0"
          style={{ touchAction: 'pan-x' }}
        >
          {/* Seletor compacto de Paleta Progressiva */}
          <label className="relative hidden min-h-[44px] items-center gap-1.5 rounded-full border border-orange-200 bg-white px-3 text-xs font-bold text-slate-700 shadow-sm transition hover:border-orange-400 sm:inline-flex dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200">
            <Palette className="h-3.5 w-3.5 shrink-0" style={{ color: 'var(--palette-ink)' }} />
            <span className="sr-only">{t.gamification.hud.paletteButton}</span>
            <select
              aria-label={t.gamification.hud.paletteButton}
              value={state.palette}
              onChange={(e) => {
                const nextPalette = e.target.value as PaletteId;
                runViewTransition(() => setPalette(nextPalette));
              }}
              className="cursor-pointer bg-transparent pr-1 text-xs font-bold focus:outline-none dark:bg-slate-900"
            >
              {PALETTE_ORDER.map((pid) => (
                <option key={pid} value={pid}>
                  {t.gamification.palettes.names[pid]}
                </option>
              ))}
            </select>
          </label>

          {/* Toggle Som (desligado por padrão) */}
          <button
            type="button"
            onClick={toggleSound}
            aria-label={soundEnabled ? t.header.soundOnLabel : t.header.soundOffLabel}
            title={soundEnabled ? t.header.soundOnLabel : t.header.soundOffLabel}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-orange-200 bg-white text-slate-700 shadow-sm transition hover:border-orange-400 hover:bg-orange-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-orange-500 dark:hover:bg-slate-800"
          >
            {soundEnabled ? (
              <Volume2 className="h-4 w-4" style={{ color: 'var(--palette-ink)' }} />
            ) : (
              <VolumeX className="h-4 w-4 text-slate-400" />
            )}
          </button>

          {/* Alternador PT | EN */}
          <button
            type="button"
            onClick={onLocaleSwitch}
            aria-label={t.header.langSwitchLabel}
            className="min-h-[44px] shrink-0 rounded-full border border-orange-200 bg-white px-3 py-1.5 text-xs font-bold tracking-wide text-slate-700 shadow-sm transition hover:border-orange-400 hover:bg-orange-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-orange-500 dark:hover:bg-slate-800"
          >
            <span
              className={locale === 'pt' ? '' : 'opacity-50'}
              style={locale === 'pt' ? { color: 'var(--palette-ink)' } : undefined}
            >
              PT
            </span>
            <span className="mx-1 opacity-40">|</span>
            <span
              className={locale === 'en' ? '' : 'opacity-50'}
              style={locale === 'en' ? { color: 'var(--palette-ink)' } : undefined}
            >
              EN
            </span>
          </button>

          {/* Toggle Claro / Escuro */}
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={theme === 'light' ? t.header.themeLightLabel : t.header.themeDarkLabel}
            title={theme === 'light' ? t.header.themeLightLabel : t.header.themeDarkLabel}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-orange-200 bg-white text-slate-700 shadow-sm transition hover:border-orange-400 hover:bg-orange-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-orange-500 dark:hover:bg-slate-800"
          >
            {theme === 'light' ? (
              <Moon className="h-4 w-4 text-slate-700" />
            ) : (
              <Sun className="h-4 w-4 text-amber-300" />
            )}
          </button>

          {/* Mini-Avatar HUD (slot direito oficial) */}
          <TopbarMiniAvatar />
        </div>
      </div>
    </header>
  );
}
