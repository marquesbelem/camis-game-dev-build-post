'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { useAppPreferences } from '@/contexts/AppPreferencesContext';
import type { GeneratedPostPair, PostAngle, RepoImageItem } from '@/types/repo';
import { LinkedInPostCard } from './LinkedInPostCard';

interface PostResultsSectionProps {
  posts: GeneratedPostPair;
  repoName: string;
  readmeImages: RepoImageItem[];
  angle: PostAngle;
  onAngleChange: (next: PostAngle) => void;
  onPostCopied: (variant: 'short' | 'elaborated') => void;
  onImageCopied: () => void;
  onImageCopyError: () => void;
}

const ANGLES: PostAngle[] = ['showcase', 'devlog', 'technical'];

export function PostResultsSection({
  posts,
  repoName,
  readmeImages,
  angle,
  onAngleChange,
  onPostCopied,
  onImageCopied,
  onImageCopyError,
}: PostResultsSectionProps) {
  const { t } = useAppPreferences();
  const [shortEdit, setShortEdit] = useState<{ base: string; text: string } | null>(null);
  const [elaboratedEdit, setElaboratedEdit] = useState<{ base: string; text: string } | null>(null);
  const [copiedVariant, setCopiedVariant] = useState<'short' | 'elaborated' | null>(null);

  const editedShort = shortEdit && shortEdit.base === posts.short.content ? shortEdit.text : null;
  const editedElaborated =
    elaboratedEdit && elaboratedEdit.base === posts.elaborated.content ? elaboratedEdit.text : null;

  const handleCopy = useCallback(
    async (variant: 'short' | 'elaborated') => {
      const textToCopy =
        variant === 'short'
          ? editedShort ?? posts.short.content
          : editedElaborated ?? posts.elaborated.content;

      try {
        await navigator.clipboard.writeText(textToCopy);
        setCopiedVariant(variant);
        onPostCopied(variant);
        window.setTimeout(() => {
          setCopiedVariant((current) => (current === variant ? null : current));
        }, 2200);
      } catch {
        // Fallback silencioso caso o navegador bloqueie clipboard fora de contexto seguro
      }
    },
    [editedShort, editedElaborated, posts.short.content, posts.elaborated.content, onPostCopied]
  );

  // Atalhos globais Alt+1 (Post Curto) e Alt+2 (Post Elaborado)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!e.altKey) return;
      if (e.key === '1') {
        e.preventDefault();
        void handleCopy('short');
      } else if (e.key === '2') {
        e.preventDefault();
        void handleCopy('elaborated');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleCopy]);

  return (
    <section className="space-y-4">
      {/* Seletor de Ângulo */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            {t.posts.angleLabel}
          </span>
          {ANGLES.map((item) => {
            const active = item === angle;
            return (
              <button
                key={item}
                type="button"
                onClick={() => onAngleChange(item)}
                className={`min-h-[38px] rounded-full px-4 py-1.5 text-xs font-bold transition ${
                  active
                    ? 'shadow-sm'
                    : 'border border-orange-200 bg-white text-slate-700 hover:border-orange-400 hover:bg-orange-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:border-orange-500'
                }`}
                style={
                  active
                    ? {
                        backgroundColor: 'var(--accent)',
                        color: 'var(--accent-fg)',
                      }
                    : undefined
                }
              >
                {t.posts.angles[item]}
              </button>
            );
          })}
        </div>

        <p className="hidden text-xs font-semibold text-slate-500 sm:block dark:text-slate-400">
          {t.posts.shortcutHint}: <kbd className="rounded bg-orange-100 px-1.5 py-0.5 text-orange-800 dark:bg-slate-800 dark:text-orange-300">Alt+1</kbd> /{' '}
          <kbd className="rounded bg-orange-100 px-1.5 py-0.5 text-orange-800 dark:bg-slate-800 dark:text-orange-300">Alt+2</kbd>
        </p>
      </div>

      {/* 2 Opções: Curto e Elaborado */}
      <div className="camis-vt-results grid gap-5 lg:grid-cols-2">
        <div
          className="camis-enter-stagger"
          style={{ '--stagger-index': 0 } as React.CSSProperties}
        >
          <LinkedInPostCard
            post={posts.short}
            repoName={repoName}
            readmeImages={readmeImages}
            editedText={editedShort}
            onEditChange={(text) => setShortEdit({ base: posts.short.content, text })}
            onResetEdit={() => setShortEdit(null)}
            onCopy={() => void handleCopy('short')}
            onImageCopied={onImageCopied}
            onImageCopyError={onImageCopyError}
            isCopied={copiedVariant === 'short'}
            shortcutLabel="Alt+1"
          />
        </div>

        <div
          className="camis-enter-stagger"
          style={{ '--stagger-index': 1 } as React.CSSProperties}
        >
          <LinkedInPostCard
            post={posts.elaborated}
            repoName={repoName}
            readmeImages={readmeImages}
            editedText={editedElaborated}
            onEditChange={(text) => setElaboratedEdit({ base: posts.elaborated.content, text })}
            onResetEdit={() => setElaboratedEdit(null)}
            onCopy={() => void handleCopy('elaborated')}
            onImageCopied={onImageCopied}
            onImageCopyError={onImageCopyError}
            isCopied={copiedVariant === 'elaborated'}
            shortcutLabel="Alt+2"
          />
        </div>
      </div>
    </section>
  );
}
