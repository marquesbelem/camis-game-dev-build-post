'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { FooterBrand } from '@/components/FooterBrand';
import { HeaderBar } from '@/components/HeaderBar';
import { PostResultsSection } from '@/components/PostResultsSection';
import { RepoInputCard } from '@/components/RepoInputCard';
import { RepoInsightsAndSeoBar } from '@/components/RepoInsightsAndSeoBar';
import { ToastContainer, type ToastMessage } from '@/components/ToastContainer';
import { useAppPreferences } from '@/contexts/AppPreferencesContext';
import { useRecentRepos } from '@/hooks/useRecentRepos';
import { buildPostsFromAnalysis } from '@/lib/post-generator/generator';
import type { GeneratePostApiResponse, PostAngle, RepoAnalysis } from '@/types/repo';

export default function HomePage() {
  const { locale, t, toggleLocale, triggerSfx } = useAppPreferences();
  const { recentRepos, addRecentRepo } = useRecentRepos();

  const [url, setUrl] = useState('');
  const [angle, setAngle] = useState<PostAngle>('showcase');
  const [analysis, setAnalysis] = useState<RepoAnalysis | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [errorCode, setErrorCode] = useState<keyof typeof t.errors | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  useEffect(() => {
    document.title = t.meta.title;
  }, [t.meta.title]);

  const pushToast = useCallback((text: string) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev, { id, text }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 3000);
  }, []);

  const posts = useMemo(() => {
    if (!analysis) return null;
    return buildPostsFromAnalysis(analysis, locale, angle);
  }, [analysis, locale, angle]);

  const handleAnalyze = useCallback(
    async (overrideUrl?: string) => {
      const targetUrl = (overrideUrl ?? url).trim();
      if (!targetUrl) {
        setErrorCode('EMPTY_URL');
        return;
      }

      setIsLoading(true);
      setErrorCode(null);
      triggerSfx('clique');

      try {
        const response = await fetch('/api/generate-post', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ url: targetUrl, locale, angle }),
        });

        const payload = (await response.json()) as Partial<GeneratePostApiResponse> & {
          errorCode?: string;
        };

        if (!response.ok || !payload.analysis) {
          const code =
            payload.errorCode && payload.errorCode in t.errors
              ? (payload.errorCode as keyof typeof t.errors)
              : 'UNEXPECTED_ERROR';
          setErrorCode(code);
          return;
        }

        setAnalysis(payload.analysis);
        addRecentRepo({
          url: payload.analysis.url,
          fullName: payload.analysis.fullName,
          platform: payload.analysis.platform,
        });
      } catch {
        setErrorCode('NETWORK_ERROR');
      } finally {
        setIsLoading(false);
      }
    },
    [url, locale, angle, triggerSfx, addRecentRepo, t.errors]
  );

  const handleAngleChange = useCallback(
    (nextAngle: PostAngle) => {
      setAngle(nextAngle);
      triggerSfx('clique');
    },
    [triggerSfx]
  );

  const handlePostCopied = useCallback(() => {
    triggerSfx('clique');
    pushToast(t.toast.copied);
  }, [triggerSfx, pushToast, t.toast.copied]);

  const handleImageCopied = useCallback(() => {
    triggerSfx('clique');
    pushToast(t.toast.imageCopied);
  }, [triggerSfx, pushToast, t.toast.imageCopied]);

  const handleImageCopyError = useCallback(() => {
    pushToast(t.toast.imageCopyError);
  }, [pushToast, t.toast.imageCopyError]);

  const errorMessage = errorCode ? t.errors[errorCode] ?? t.errors.UNEXPECTED_ERROR : null;

  return (
    <div className="flex min-h-screen flex-col">
      <HeaderBar onLocaleSwitch={toggleLocale} />

      <main className="mx-auto w-full max-w-6xl flex-1 space-y-6 px-4 py-6 sm:px-6 sm:py-10">
        {/* Hero Compacto Mobile-First */}
        <section className="mx-auto max-w-3xl text-center">
          <span className="inline-flex items-center gap-2 rounded-full border border-orange-200 bg-orange-100/80 px-4 py-1 text-xs font-extrabold text-orange-800 dark:border-orange-500/30 dark:bg-orange-950/60 dark:text-orange-300">
            {t.hero.badge}
          </span>
          <h1 className="mt-3 font-display text-2xl leading-tight tracking-tight text-slate-900 sm:text-4xl dark:text-white">
            {t.hero.title}
          </h1>
          <p className="mt-2.5 text-sm font-medium leading-relaxed text-slate-600 sm:text-base dark:text-slate-300">
            {t.hero.subtitle}
          </p>
        </section>

        {/* Formulário de Entrada */}
        <RepoInputCard
          url={url}
          onUrlChange={setUrl}
          onSubmit={handleAnalyze}
          isLoading={isLoading}
          errorMessage={errorMessage}
          recentRepos={recentRepos}
        />

        {/* Resultados: Raio-X + Pontuação SEO + 2 Opções de Publicação */}
        {analysis && posts && (
          <div className="space-y-6">
            <RepoInsightsAndSeoBar analysis={analysis} seo={posts.seo} />
            <PostResultsSection
              posts={posts}
              repoName={analysis.name}
              readmeImages={analysis.readmeImages}
              angle={angle}
              onAngleChange={handleAngleChange}
              onPostCopied={handlePostCopied}
              onImageCopied={handleImageCopied}
              onImageCopyError={handleImageCopyError}
            />
          </div>
        )}
      </main>

      <FooterBrand />

      <ToastContainer toasts={toasts} />
    </div>
  );
}
