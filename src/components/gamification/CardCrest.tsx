'use client';

import React from 'react';
import { useAppPreferences } from '@/contexts/AppPreferencesContext';
import { useProgression } from '@/contexts/ProgressionContext';

/**
 * Slot 3 Cosmetic: Decorative corner watermark rendered inside main .camis-surface-card containers.
 */
export function CardCrest() {
  const { theme } = useAppPreferences();
  const { cosmeticSlots } = useProgression();
  const crest = cosmeticSlots.crest;

  if (!crest) return null;

  const src = theme === 'dark' ? crest.crestDark : crest.crestLight;

  return (
    /* eslint-disable-next-line @next/next/no-img-element */
    <img
      src={src}
      alt=""
      width={160}
      height={160}
      aria-hidden="true"
      className={`camis-card-crest pointer-events-none select-none ${
        crest.rank === 2 ? 'opacity-20 dark:opacity-25' : 'opacity-15 dark:opacity-20'
      }`}
    />
  );
}
