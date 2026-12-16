'use client';

import React from 'react';
import { History, Link2, Loader2, Sparkles } from 'lucide-react';
import { CardCrest } from '@/components/gamification/CardCrest';
import { useAppPreferences } from '@/contexts/AppPreferencesContext';
import { MAX_REPO_URL_LENGTH } from '@/lib/repo-extractor/url-parser';
import type { RecentRepoItem } from '@/hooks/useRecentRepos';

interface RepoInputCardProps {
  url: string;
  onUrlChange: (value: string) => void;
  onSubmit: (targetUrl?: string) => void;
  isLoading: boolean;
  errorMessage: string | null;
  recentRepos: RecentRepoItem[];
}

const EXAMPLE_REPO_URL = 'https://github.com/marquesbelem/camis-game-dev-brand-identity-skill';

export function RepoInputCard({
  url,
  onUrlChange,
  onSubmit,
  isLoading,
  errorMessage,
  recentRepos,
}: RepoInputCardProps) {
  const { t } = useAppPreferences();

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSubmit();
  };

  return (
    <section className="camis-surface-card relative overflow-hidden rounded-3xl p-5 sm:p-7">
      <CardCrest />
      <form onSubmit={handleFormSubmit} className="relative z-10 space-y-4">
        <label
          htmlFor="repo-url-input"
          className="block text-sm font-bold text-slate-800 dark:text-slate-100"
        >
          {t.input.label}
        </label>

        <div className="flex flex-col gap-3 sm:flex-row">
          <div className="relative flex-1">
            <Link2 className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-orange-500" />
            <input
              id="repo-url-input"
              type="text"
              value={url}
              onChange={(e) => onUrlChange(e.target.value)}
              placeholder={t.input.placeholder}
              maxLength={MAX_REPO_URL_LENGTH}
              autoComplete="off"
              spellCheck={false}
              disabled={isLoading}
              className="w-full rounded-full border-2 border-orange-200 bg-orange-50/40 py-3.5 pl-12 pr-5 text-sm font-medium text-slate-900 placeholder:text-slate-400 focus:border-orange-500 focus:bg-white focus:outline-none disabled:opacity-60 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-orange-400"
            />
          </div>

          <button
            type="submit"
            disabled={isLoading}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full px-6 py-3.5 text-sm font-bold shadow-md transition disabled:cursor-not-allowed disabled:opacity-70"
            style={{
              backgroundColor: 'var(--accent)',
              color: 'var(--accent-fg)',
            }}
          >
            {isLoading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>{t.input.generatingButton}</span>
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4" />
                <span>{t.input.generateButton}</span>
              </>
            )}
          </button>
        </div>

        <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
          {t.input.publicHint}
        </p>

        {errorMessage && (
          <div
            role="alert"
            className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300"
          >
            {errorMessage}
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2 pt-1">
          <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
            {t.input.exampleLabel}
          </span>
          <button
            type="button"
            disabled={isLoading}
            onClick={() => {
              onUrlChange(EXAMPLE_REPO_URL);
              onSubmit(EXAMPLE_REPO_URL);
            }}
            className="rounded-full border border-orange-200 bg-orange-50 px-3 py-1 text-xs font-bold text-orange-700 transition hover:border-orange-400 hover:bg-orange-100 dark:border-orange-500/30 dark:bg-orange-950/50 dark:text-orange-300 dark:hover:bg-orange-900/50"
          >
            {t.input.exampleRepoName}
          </button>

          {recentRepos.length > 0 && (
            <>
              <span className="ml-1 inline-flex items-center gap-1 text-xs font-semibold text-slate-400">
                <History className="h-3.5 w-3.5" />
                {t.input.recentLabel}
              </span>
              {recentRepos.slice(0, 3).map((item) => (
                <button
                  key={item.url}
                  type="button"
                  disabled={isLoading}
                  onClick={() => {
                    onUrlChange(item.url);
                    onSubmit(item.url);
                  }}
                  className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-semibold text-slate-700 transition hover:border-orange-300 hover:bg-orange-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:border-orange-500/50"
                >
                  {item.fullName}
                </button>
              ))}
            </>
          )}
        </div>
      </form>
    </section>
  );
}
