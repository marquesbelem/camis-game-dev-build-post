'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { FooterBrand } from '@/components/FooterBrand';
import { GuildSupportCard } from '@/components/GuildSupportCard';
import { HeaderBar } from '@/components/HeaderBar';
import { InsufficientRepoNoticeCard } from '@/components/InsufficientRepoNoticeCard';
import { PostResultsSection } from '@/components/PostResultsSection';
import { RepoInputCard } from '@/components/RepoInputCard';
import { RepoInsightsAndSeoBar } from '@/components/RepoInsightsAndSeoBar';
import { PlayerHubModal } from '@/components/gamification/PlayerHubModal';
import { TierUpModal } from '@/components/gamification/TierUpModal';
import { useAppPreferences } from '@/contexts/AppPreferencesContext';
import { useProgression } from '@/contexts/ProgressionContext';
import { useRecentRepos } from '@/hooks/useRecentRepos';
import { trackEvent } from '@/lib/analytics';
import { runViewTransition } from '@/lib/motion/view-transition';
import { buildPostsFromAnalysis } from '@/lib/post-generator/generator';
import { parseRepoUrl } from '@/lib/repo-extractor/url-parser';
import {
  getInsufficientContentTips,
  hasSufficientContentForPosts,
} from '@/lib/post-generator/seo-scorer';
import type { GeneratePostApiResponse, Locale, PostAngle, RepoAnalysis } from '@/types/repo';

export default function HomePage() {
  const { locale, t, toggleLocale, triggerSfx } = useAppPreferences();
  const { recordAction, pushToast } = useProgression();
  const { recentRepos, addRecentRepo } = useRecentRepos();

  const [url, setUrl] = useState('');
  const [angle, setAngle] = useState<PostAngle>('showcase');
  const [analysis, setAnalysis] = useState<RepoAnalysis | null>(null);
  const [manualLocaleOverride, setManualLocaleOverride] = useState<Locale | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [errorCode, setErrorCode] = useState<keyof typeof t.errors | null>(null);

  useEffect(() => {
    document.title = t.meta.title;
  }, [t.meta.title]);

  const isSufficient = useMemo(
    () => (analysis ? hasSufficientContentForPosts(analysis) : false),
    [analysis]
  );

  const insufficientTips = useMemo(
    () => (analysis && !isSufficient ? getInsufficientContentTips(analysis) : []),
    [analysis, isSufficient]
  );

  const posts = useMemo(() => {
    if (!analysis || !isSufficient) return null;
    return buildPostsFromAnalysis(analysis, manualLocaleOverride ?? locale, angle, {
      respectRepoLocale: manualLocaleOverride === null,
    });
  }, [analysis, isSufficient, locale, manualLocaleOverride, angle]);

  const handleHeaderLocaleSwitch = useCallback(() => {
    const nextLocale: Locale = locale === 'pt' ? 'en' : 'pt';
    setManualLocaleOverride(nextLocale);
    toggleLocale();
  }, [locale, toggleLocale]);

  const handleAnalyze = useCallback(
    async (overrideUrl?: string) => {
      const targetUrl = (overrideUrl ?? url).trim();
      if (!targetUrl) {
        setErrorCode('EMPTY_URL');
        return;
      }

      // Validação local imediata (mesmas regras do servidor): bloqueia comandos, código e links diretos para scripts.
      const localCheck = parseRepoUrl(targetUrl);
      if (!localCheck.ok) {
        setErrorCode(localCheck.errorCode);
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
        setManualLocaleOverride(null);
        if (!payload.insufficientContent && hasSufficientContentForPosts(payload.analysis)) {
          addRecentRepo({
            url: payload.analysis.url,
            fullName: payload.analysis.fullName,
            platform: payload.analysis.platform,
          });
          recordAction('analyze_repo', { repoUrl: payload.analysis.url });
          trackEvent('generate_post', {
            platform: payload.analysis.platform,
            angle,
            locale,
          });
        } else {
          trackEvent('generate_post_insufficient', {
            platform: payload.analysis.platform,
            locale,
          });
        }
      } catch {
        setErrorCode('NETWORK_ERROR');
      } finally {
        setIsLoading(false);
      }
    },
    [url, locale, angle, triggerSfx, addRecentRepo, recordAction, t]
  );

  const handleAngleChange = useCallback(
    (nextAngle: PostAngle) => {
      runViewTransition(() => setAngle(nextAngle));
      triggerSfx('clique');
      if (analysis) {
        recordAction('switch_angle', { repoUrl: analysis.url, angle: nextAngle });
        trackEvent('switch_angle', { angle: nextAngle, locale });
      }
    },
    [analysis, locale, recordAction, triggerSfx]
  );

  const handlePostCopied = useCallback(
    (variant: 'short' | 'elaborated') => {
      triggerSfx('clique');
      pushToast(t.toast.copied);
      if (analysis) {
        recordAction('copy_post', {
          repoUrl: analysis.url,
          angle,
          variant,
        });
        trackEvent('copy_post', {
          variant,
          angle,
          locale,
        });
      }
    },
    [analysis, angle, locale, pushToast, recordAction, t.toast.copied, triggerSfx]
  );

  const handleImageCopied = useCallback(() => {
    triggerSfx('clique');
    pushToast(t.toast.imageCopied);
    if (analysis) {
      recordAction('copy_image', { repoUrl: analysis.url });
    }
  }, [analysis, pushToast, recordAction, t.toast.imageCopied, triggerSfx]);

  const handleImageCopyError = useCallback(() => {
    pushToast(t.toast.imageCopyError);
  }, [pushToast, t.toast.imageCopyError]);

  const errorMessage = errorCode ? t.errors[errorCode] ?? t.errors.UNEXPECTED_ERROR : null;

  return (
    <div className="flex min-h-screen flex-col">
      <HeaderBar onLocaleSwitch={handleHeaderLocaleSwitch} />

      <main className="mx-auto w-full max-w-6xl flex-1 space-y-6 px-4 py-6 sm:px-6 sm:py-10">
        {/* Hero Compacto Mobile-First */}
        <section
          className="camis-enter-stagger mx-auto max-w-3xl text-center"
          style={{ '--stagger-index': 0 } as React.CSSProperties}
        >
          <span
            className="inline-flex items-center gap-2 rounded-full border px-4 py-1 text-xs font-extrabold"
            style={{
              backgroundColor: 'var(--accent-soft)',
              borderColor: 'var(--tier-primary)',
              color: 'var(--palette-ink)',
            }}
          >
            {t.hero.badge}
          </span>
          <h1 className="tier-foil-title mt-3 font-display text-2xl leading-tight tracking-tight sm:text-4xl">
            {t.hero.title}
          </h1>
          <p className="mt-2.5 text-sm font-medium leading-relaxed text-slate-600 sm:text-base dark:text-slate-300">
            {t.hero.subtitle.split(/(GitHub|GitLab)/g).map((part, i) =>
              part === 'GitHub' || part === 'GitLab' ? (
                <span key={i} className="tier-foil-title font-bold">
                  {part}
                </span>
              ) : (
                part
              )
            )}
          </p>
        </section>

        {/* Formulário de Entrada */}
        <div
          className="camis-enter-stagger"
          style={{ '--stagger-index': 1 } as React.CSSProperties}
        >
          <RepoInputCard
            url={url}
            onUrlChange={setUrl}
            onSubmit={handleAnalyze}
            isLoading={isLoading}
            errorMessage={errorMessage}
            recentRepos={recentRepos}
          />
        </div>

        {/* Aviso amigável para repositório vazio ou com conteúdo insuficiente */}
        {analysis && !isSufficient && (
          <div
            className="camis-enter-stagger"
            style={{ '--stagger-index': 0 } as React.CSSProperties}
          >
            <InsufficientRepoNoticeCard
              analysis={analysis}
              tips={insufficientTips}
              isLoading={isLoading}
              onRetry={handleAnalyze}
            />
          </div>
        )}

        {/* Resultados: Raio-X + Pontuação SEO + 2 Opções de Publicação */}
        {analysis && isSufficient && posts && (
          <div className="space-y-6">
            <div
              className="camis-enter-stagger"
              style={{ '--stagger-index': 0 } as React.CSSProperties}
            >
              <RepoInsightsAndSeoBar analysis={analysis} seo={posts.seo} />
            </div>
            <div
              className="camis-enter-stagger"
              style={{ '--stagger-index': 1 } as React.CSSProperties}
            >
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
          </div>
        )}
      </main>

      <GuildSupportCard />

      <FooterBrand />

      <PlayerHubModal />
      <TierUpModal />
    </div>
  );
}
