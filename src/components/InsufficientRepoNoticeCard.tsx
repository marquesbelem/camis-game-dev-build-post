'use client';

import React from 'react';
import { AlertCircle, ExternalLink, Lightbulb, RefreshCw } from 'lucide-react';
import { CardCrest } from '@/components/gamification/CardCrest';
import { useAppPreferences } from '@/contexts/AppPreferencesContext';
import type { RepoAnalysis, SeoTipKey } from '@/types/repo';

interface InsufficientRepoNoticeCardProps {
  analysis: RepoAnalysis;
  tips: SeoTipKey[];
  isLoading: boolean;
  onRetry: (repoUrl: string) => void;
}

export function InsufficientRepoNoticeCard({
  analysis,
  tips,
  isLoading,
  onRetry,
}: InsufficientRepoNoticeCardProps) {
  const { t } = useAppPreferences();

  return (
    <section
      role="status"
      className="camis-surface-card relative overflow-hidden rounded-3xl p-5 sm:p-7"
    >
      <CardCrest />
      <div className="relative z-10 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="rounded-full bg-orange-100 px-3 py-1 text-xs font-bold tracking-wide text-orange-700 dark:bg-orange-950 dark:text-orange-300">
              {analysis.platform === 'github' ? 'GitHub' : 'GitLab'}
            </span>
            <h2 className="tier-foil-title text-base font-extrabold">{analysis.fullName}</h2>
          </div>

          <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-3 py-1 text-xs font-bold text-amber-900 dark:bg-amber-950/70 dark:text-amber-300">
            <AlertCircle className="h-3.5 w-3.5" />
            {t.emptyRepoNotice.badge}
          </span>
        </div>

        <div className="space-y-1.5">
          <h3 className="text-base font-extrabold text-slate-900 sm:text-lg dark:text-slate-100">
            {t.emptyRepoNotice.title}
          </h3>
          <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
            {t.emptyRepoNotice.description}
          </p>
        </div>

        {tips.length > 0 && (
          <div className="camis-subcard rounded-2xl p-4 sm:p-5">
            <p className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wide text-orange-700 dark:text-orange-300">
              <Lightbulb className="h-4 w-4 shrink-0 text-amber-500" />
              <span>{t.emptyRepoNotice.tipsTitle}</span>
            </p>
            <ul className="mt-3 space-y-2 text-sm font-medium text-slate-700 dark:text-slate-200">
              {tips.map((tipKey) => (
                <li key={tipKey} className="flex items-start gap-2">
                  <span className="mt-0.5 text-orange-500">•</span>
                  <span>{t.insights.tips[tipKey]}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-3 pt-1">
          <button
            type="button"
            disabled={isLoading}
            onClick={() => onRetry(analysis.url)}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full px-5 py-2.5 text-xs font-bold shadow-sm transition disabled:cursor-not-allowed disabled:opacity-60"
            style={{
              backgroundColor: 'var(--accent)',
              color: 'var(--accent-fg)',
            }}
          >
            <RefreshCw className={`h-4 w-4 ${isLoading ? 'animate-spin' : ''}`} />
            <span>{t.emptyRepoNotice.retryButton}</span>
          </button>

          <a
            href={analysis.url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full border border-orange-200 bg-white px-5 py-2.5 text-xs font-bold text-slate-700 transition hover:border-orange-400 hover:bg-orange-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-orange-500"
          >
            <ExternalLink className="h-4 w-4" />
            <span>{t.emptyRepoNotice.openRepoButton}</span>
          </a>
        </div>
      </div>
    </section>
  );
}
