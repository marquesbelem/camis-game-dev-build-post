'use client';

import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { ptDictionary, type TranslationDictionary } from '@/i18n/pt';
import { enDictionary } from '@/i18n/en';
import { runViewTransition } from '@/lib/motion/view-transition';
import { playSfx, type SfxEvent } from '@/lib/sfx/sound-engine';
import type { Locale } from '@/types/repo';

export type ThemeMode = 'light' | 'dark';

interface AppPreferencesContextValue {
  locale: Locale;
  t: TranslationDictionary;
  theme: ThemeMode;
  soundEnabled: boolean;
  setLocale: (next: Locale) => void;
  toggleLocale: () => void;
  toggleTheme: () => void;
  toggleSound: () => void;
  triggerSfx: (event: SfxEvent) => void;
}

const AppPreferencesContext = createContext<AppPreferencesContextValue | null>(null);

const STORAGE_LOCALE_KEY = 'camis_buildpost_locale';
const STORAGE_THEME_KEY = 'camis_buildpost_theme';
const STORAGE_SOUND_KEY = 'camis_buildpost_sound';

export function AppPreferencesProvider({ children }: { children: React.ReactNode }) {
  // Padrões obrigatórios da skill cami-brand-identity: Light Mode, PT-BR, Som desligado
  const [locale, setLocaleState] = useState<Locale>('pt');
  const [theme, setTheme] = useState<ThemeMode>('light');
  const [soundEnabled, setSoundEnabled] = useState<boolean>(false);

  useEffect(() => {
    queueMicrotask(() => {
      try {
        const savedLocale = window.localStorage.getItem(STORAGE_LOCALE_KEY);
        if (savedLocale === 'en' || savedLocale === 'pt') {
          setLocaleState(savedLocale);
        }

        const savedTheme = window.localStorage.getItem(STORAGE_THEME_KEY);
        if (savedTheme === 'dark' || savedTheme === 'light') {
          setTheme(savedTheme);
          document.documentElement.classList.toggle('dark', savedTheme === 'dark');
        } else {
          document.documentElement.classList.remove('dark');
        }

        const savedSound = window.localStorage.getItem(STORAGE_SOUND_KEY);
        if (savedSound === 'true') {
          setSoundEnabled(true);
        }
      } catch {
        // Ignora erros de storage em modo privado restrito
      }
    });
  }, []);

  const setLocale = useCallback((next: Locale) => {
    setLocaleState(next);
    try {
      window.localStorage.setItem(STORAGE_LOCALE_KEY, next);
    } catch {
      // ignore
    }
  }, []);

  const toggleLocale = useCallback(() => {
    setLocaleState((prev) => {
      const next: Locale = prev === 'pt' ? 'en' : 'pt';
      try {
        window.localStorage.setItem(STORAGE_LOCALE_KEY, next);
      } catch {
        // ignore
      }
      playSfx('clique', soundEnabled);
      return next;
    });
  }, [soundEnabled]);

  const toggleTheme = useCallback(() => {
    const next: ThemeMode = theme === 'light' ? 'dark' : 'light';
    runViewTransition(() => {
      setTheme(next);
      document.documentElement.classList.toggle('dark', next === 'dark');
    });
    try {
      window.localStorage.setItem(STORAGE_THEME_KEY, next);
    } catch {
      // ignore
    }
    playSfx(next === 'dark' ? 'toggle_on' : 'toggle_off', soundEnabled);
  }, [theme, soundEnabled]);

  const toggleSound = useCallback(() => {
    setSoundEnabled((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(STORAGE_SOUND_KEY, String(next));
      } catch {
        // ignore
      }
      playSfx(next ? 'toggle_on' : 'toggle_off', true, true);
      return next;
    });
  }, []);

  const triggerSfx = useCallback(
    (event: SfxEvent) => {
      playSfx(event, soundEnabled);
    },
    [soundEnabled]
  );

  const t = locale === 'en' ? enDictionary : ptDictionary;

  return (
    <AppPreferencesContext.Provider
      value={{
        locale,
        t,
        theme,
        soundEnabled,
        setLocale,
        toggleLocale,
        toggleTheme,
        toggleSound,
        triggerSfx,
      }}
    >
      {children}
    </AppPreferencesContext.Provider>
  );
}

export function useAppPreferences() {
  const ctx = useContext(AppPreferencesContext);
  if (!ctx) {
    throw new Error('useAppPreferences must be used within AppPreferencesProvider');
  }
  return ctx;
}
