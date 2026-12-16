'use client';

import React, { useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Cpu,
  FileText,
  Gamepad2,
  GitCommitHorizontal,
  Image as ImageIcon,
  ShieldCheck,
  Star,
  TrendingUp,
} from 'lucide-react';
import { CardCrest } from '@/components/gamification/CardCrest';
import { useAppPreferences } from '@/contexts/AppPreferencesContext';
import { pickBestRepoSummary } from '@/lib/post-generator/text-locale';
import type { RepoAnalysis, SeoReport } from '@/types/repo';

interface RepoInsightsAndSeoBarProps {
  analysis: RepoAnalysis;
  seo: SeoReport;
}

export function RepoInsightsAndSeoBar({ analysis, seo }: RepoInsightsAndSeoBarProps) {
  const { locale, t } = useAppPreferences();
  const [showTips, setShowTips] = useState(false);

  const summaryText = pickBestRepoSummary(analysis, locale);

  const seoColorClass =
    seo.score >= 85
      ? 'from-emerald-500 to-teal-400'
      : seo.score >= 70
        ? 'from-amber-400 to-yellow-300'
        : 'from-orange-600 to-orange-400';

  const seoBadgeText =
    seo.tier === 'excellent'
      ? t.insights.seoExcellent
      : seo.tier === 'good'
        ? t.insights.seoGood
        : t.insights.seoNeedsWork;

  return (
    <section className="grid gap-4 lg:grid-cols-12">
      {/* Raio-X do Repositório */}
      <div className="camis-surface-card relative overflow-hidden rounded-3xl p-5 lg:col-span-7">
        <CardCrest />
        <div className="relative z-10 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="rounded-full bg-orange-100 px-3 py-1 text-xs font-bold tracking-wide text-orange-700 dark:bg-orange-950 dark:text-orange-300">
              {analysis.platform === 'github' ? 'GitHub' : 'GitLab'}
            </span>
            <h2 className="tier-foil-title text-base font-extrabold">
              {analysis.fullName}
            </h2>
          </div>

          {analysis.gameEngine && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-3 py-1 text-xs font-bold text-amber-900 dark:bg-amber-950/70 dark:text-amber-300">
              <Gamepad2 className="h-3.5 w-3.5" />
              {analysis.gameEngine}
            </span>
          )}
        </div>

        {summaryText && (
          <p className="mt-2.5 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
            {summaryText}
          </p>
        )}

        <div className="mt-4 flex flex-wrap items-center gap-2 text-xs font-semibold text-slate-600 dark:text-slate-300">
          <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-3 py-1 dark:bg-slate-800">
            <FileText className="h-3.5 w-3.5 text-orange-500" />
            {analysis.hasReadme ? t.insights.readmeOk : t.insights.readmeMissing}
          </span>

          {analysis.recentCommits.length > 0 && (
            <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-3 py-1 dark:bg-slate-800">
              <GitCommitHorizontal className="h-3.5 w-3.5 text-orange-500" />
              {analysis.recentCommits.length}{' '}
              {analysis.recentCommits.length === 1
                ? t.insights.commitSingular
                : t.insights.commitsCount}
            </span>
          )}

          {analysis.stars > 0 && (
            <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-3 py-1 dark:bg-slate-800">
              <Star className="h-3.5 w-3.5 text-amber-500" />
              {analysis.stars}{' '}
              {analysis.stars === 1 ? t.insights.starSingular : t.insights.starsLabel}
            </span>
          )}

          {analysis.readmeImages.length > 0 && (
            <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-3 py-1 dark:bg-slate-800">
              <ImageIcon className="h-3.5 w-3.5 text-orange-500" />
              {analysis.readmeImages.length}{' '}
              {analysis.readmeImages.length === 1
                ? t.insights.imagesFoundSingular
                : t.insights.imagesFoundPlural}
            </span>
          )}

          {analysis.voiceProfile && (
            <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-3 py-1 dark:bg-slate-800">
              {t.insights.voiceTone[analysis.voiceProfile.tone]}
            </span>
          )}

          {(analysis.securityFilteredCount ?? 0) > 0 && (
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-3 py-1 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300">
              <ShieldCheck className="h-3.5 w-3.5" />
              {analysis.securityFilteredCount}{' '}
              {analysis.securityFilteredCount === 1
                ? t.insights.securityFilteredSingular
                : t.insights.securityFilteredPlural}
            </span>
          )}
        </div>

        {analysis.techStack.length > 0 && (
          <div className="mt-3 flex flex-wrap items-center gap-1.5">
            <Cpu className="mr-1 h-4 w-4 text-orange-500" />
            {analysis.techStack.map((tech) => (
              <span
                key={tech}
                className="rounded-full border border-orange-200 bg-orange-50/70 px-2.5 py-0.5 text-xs font-bold text-orange-800 dark:border-slate-700 dark:bg-slate-800 dark:text-orange-300"
              >
                {tech}
              </span>
            ))}
          </div>
        )}

        {analysis.fetchedViaFallback && (
          <p className="mt-3 text-[11px] font-semibold text-amber-700 dark:text-amber-400">
            ⚡ {t.insights.fallbackNotice}
          </p>
        )}
      </div>

      {/* Medidor de Score SEO */}
      <div className="camis-surface-card relative flex flex-col justify-between overflow-hidden rounded-3xl p-5 lg:col-span-5">
        <CardCrest />
        <div className="relative z-10">
          <div className="flex items-center justify-between gap-2">
            <span className="tier-foil-title inline-flex items-center gap-1.5 text-sm font-extrabold">
              <TrendingUp className="h-4 w-4" style={{ color: 'var(--palette-ink)' }} />
              {t.insights.seoTitle}
            </span>
            <span className="font-display text-xl" style={{ color: 'var(--palette-ink)' }}>
              {seo.score}%
            </span>
          </div>

          <div className="mt-3 h-3 w-full overflow-hidden rounded-full bg-orange-100 dark:bg-slate-800">
            <div
              className={`camis-gpu-bar-fill bg-gradient-to-r ${seoColorClass}`}
              style={{
                transform: `translate3d(-${100 - Math.min(100, Math.max(0, seo.score))}%, 0, 0)`,
              }}
            />
          </div>

          <p className="mt-2.5 flex items-center gap-1.5 text-xs font-bold text-slate-700 dark:text-slate-200">
            <CheckCircle2 className="h-4 w-4 text-emerald-500" />
            {seoBadgeText}
          </p>
        </div>

        {seo.tips.length > 0 && (
          <div className="mt-3">
            <button
              type="button"
              onClick={() => setShowTips((v) => !v)}
              className="inline-flex items-center gap-1 rounded-full bg-orange-50 px-3 py-1 text-xs font-bold text-orange-700 transition hover:bg-orange-100 dark:bg-slate-800 dark:text-orange-300 dark:hover:bg-slate-700"
            >
              <span>{showTips ? t.insights.seoTipsHide : t.insights.seoTipsToggle}</span>
              {showTips ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
            </button>

            {showTips && (
              <ul className="camis-subcard mt-2.5 space-y-1.5 rounded-2xl p-3 text-xs font-medium text-slate-700 dark:text-slate-300">
                {seo.tips.map((tipKey) => (
                  <li key={tipKey} className="flex items-start gap-1.5">
                    <span className="mt-0.5 text-orange-500">•</span>
                    <span>{t.insights.tips[tipKey]}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
