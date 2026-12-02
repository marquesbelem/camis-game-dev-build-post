'use client';

import React, { useState } from 'react';
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  Image as ImageIcon,
  ImageOff,
  Loader2,
  Pencil,
  RotateCcw,
} from 'lucide-react';
import { useAppPreferences } from '@/contexts/AppPreferencesContext';
import { copyImageToClipboard, downloadImageFile } from '@/lib/media/image-clipboard';
import type { GeneratedPost, RepoImageItem } from '@/types/repo';

interface LinkedInPostCardProps {
  post: GeneratedPost;
  repoName: string;
  readmeImages: RepoImageItem[];
  editedText: string | null;
  onEditChange: (value: string) => void;
  onResetEdit: () => void;
  onCopy: () => void;
  onImageCopied: () => void;
  onImageCopyError: () => void;
  isCopied: boolean;
  shortcutLabel: string;
}

export function LinkedInPostCard({
  post,
  repoName,
  readmeImages,
  editedText,
  onEditChange,
  onResetEdit,
  onCopy,
  onImageCopied,
  onImageCopyError,
  isCopied,
  shortcutLabel,
}: LinkedInPostCardProps) {
  const { t } = useAppPreferences();
  const [isEditing, setIsEditing] = useState(false);
  const [selectedUrlOverride, setSelectedUrlOverride] = useState<string | null | undefined>(
    undefined
  );
  const [failedUrls, setFailedUrls] = useState<Record<string, boolean>>({});
  const [isCopyingImage, setIsCopyingImage] = useState(false);
  const [imageCopiedState, setImageCopiedState] = useState(false);

  const activeText = editedText ?? post.content;
  const firstBreak = activeText.indexOf('\n\n');
  const hookText = firstBreak >= 0 ? activeText.slice(0, firstBreak) : activeText.slice(0, 175);
  const restText = firstBreak >= 0 ? activeText.slice(firstBreak + 2) : '';

  const activeWords = activeText.split(/\s+/).filter(Boolean).length;
  const activeReadSec = Math.max(8, Math.round((activeWords / 190) * 60));

  const title = post.variant === 'short' ? t.posts.shortTitle : t.posts.elaboratedTitle;
  const badge = post.variant === 'short' ? t.posts.shortBadge : t.posts.elaboratedBadge;

  const validImages = readmeImages.filter((img) => !failedUrls[img.url]);
  const activeImage: RepoImageItem | null =
    selectedUrlOverride === null
      ? null
      : (selectedUrlOverride
          ? validImages.find((img) => img.url === selectedUrlOverride)
          : undefined) ??
        validImages[0] ??
        null;

  const handleCopyImage = async () => {
    if (!activeImage || isCopyingImage) return;
    setIsCopyingImage(true);
    try {
      await copyImageToClipboard(activeImage.url);
      setImageCopiedState(true);
      onImageCopied();
      window.setTimeout(() => {
        setImageCopiedState(false);
      }, 2200);
    } catch {
      onImageCopyError();
    } finally {
      setIsCopyingImage(false);
    }
  };

  const handleDownloadImage = async () => {
    if (!activeImage) return;
    try {
      await downloadImageFile(activeImage.url, `${repoName}-${post.variant}`);
    } catch {
      onImageCopyError();
    }
  };

  return (
    <article className="flex flex-col justify-between rounded-3xl border border-orange-200/90 bg-white p-5 shadow-md shadow-orange-500/5 sm:p-6 dark:border-slate-800 dark:bg-slate-900 dark:shadow-none">
      <div>
        {/* Cabeçalho do Card */}
        <div className="flex flex-wrap items-center justify-between gap-2 pb-4">
          <div className="flex items-center gap-2.5">
            <h3 className="text-base font-extrabold text-slate-900 dark:text-white">{title}</h3>
            <span className="rounded-full bg-orange-100 px-2.5 py-0.5 text-[11px] font-bold text-orange-700 dark:bg-orange-950 dark:text-orange-300">
              {badge}
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            {editedText !== null && (
              <button
                type="button"
                onClick={onResetEdit}
                className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-600 transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
              >
                <RotateCcw className="h-3 w-3" />
                {t.posts.resetButton}
              </button>
            )}

            <button
              type="button"
              onClick={() => setIsEditing((v) => !v)}
              className="inline-flex items-center gap-1 rounded-full border border-orange-200 bg-orange-50/70 px-3 py-1 text-xs font-bold text-orange-700 transition hover:bg-orange-100 dark:border-slate-700 dark:bg-slate-800 dark:text-orange-300 dark:hover:bg-slate-700"
            >
              <Pencil className="h-3 w-3" />
              {isEditing ? t.posts.doneEditButton : t.posts.editButton}
            </button>
          </div>
        </div>

        {/* Corpo: Preview estilo LinkedIn ou Editor Inline */}
        {isEditing ? (
          <textarea
            value={activeText}
            onChange={(e) => onEditChange(e.target.value)}
            rows={post.variant === 'short' ? 11 : 17}
            className="w-full rounded-2xl border-2 border-orange-300 bg-orange-50/30 p-4 text-sm leading-relaxed text-slate-800 focus:border-orange-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:focus:border-orange-400"
          />
        ) : (
          <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-[#f8fafc] dark:border-slate-800 dark:bg-slate-950/70">
            <div className="p-4 text-sm leading-relaxed text-slate-800 dark:text-slate-200">
              {/* Hook antes da dobra */}
              <p className="whitespace-pre-line font-semibold text-slate-900 dark:text-white">
                {hookText}
              </p>

              {/* Indicador visual da dobra "...ver mais" */}
              {restText && (
                <>
                  <div className="my-3 flex items-center gap-2">
                    <div className="h-px flex-1 border-t border-dashed border-orange-300 dark:border-orange-500/40" />
                    <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-amber-900 dark:bg-amber-950/80 dark:text-amber-300">
                      {t.posts.foldLineLabel}
                    </span>
                    <div className="h-px flex-1 border-t border-dashed border-orange-300 dark:border-orange-500/40" />
                  </div>

                  <p className="whitespace-pre-line text-slate-700 dark:text-slate-300">{restText}</p>
                </>
              )}
            </div>

            {/* Pré-visualização de Imagem do README dentro do Post */}
            {activeImage && (
              <div className="border-t border-slate-200/80 bg-white dark:border-slate-800 dark:bg-slate-900">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={`/api/image-proxy?url=${encodeURIComponent(activeImage.url)}`}
                  alt={activeImage.alt}
                  onError={() =>
                    setFailedUrls((prev) => ({
                      ...prev,
                      [activeImage.url]: true,
                    }))
                  }
                  className="max-h-72 w-full object-contain bg-slate-100/70 dark:bg-slate-950"
                />
              </div>
            )}
          </div>
        )}

        {/* Controles de Mídia do README */}
        {validImages.length > 0 && (
          <div className="mt-3 space-y-2.5 rounded-2xl border border-orange-100 bg-orange-50/40 p-3 dark:border-slate-800 dark:bg-slate-950/50">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-700 dark:text-slate-200">
                <ImageIcon className="h-3.5 w-3.5 text-orange-500" />
                {t.posts.mediaLabel}
              </span>

              {activeImage && (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={isCopyingImage}
                    onClick={() => void handleCopyImage()}
                    className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-[11px] font-bold transition ${
                      imageCopiedState
                        ? 'bg-emerald-600 text-white'
                        : 'border border-orange-300 bg-white text-orange-700 hover:bg-orange-100 dark:border-orange-500/40 dark:bg-slate-900 dark:text-orange-300 dark:hover:bg-slate-800'
                    }`}
                  >
                    {isCopyingImage ? (
                      <Loader2 className="h-3 w-3 animate-spin" />
                    ) : imageCopiedState ? (
                      <Check className="h-3 w-3" />
                    ) : (
                      <Copy className="h-3 w-3" />
                    )}
                    <span>
                      {imageCopiedState ? t.posts.copiedImageButton : t.posts.copyImageButton}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => void handleDownloadImage()}
                    className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
                  >
                    <Download className="h-3 w-3" />
                    <span>{t.posts.downloadImageButton}</span>
                  </button>
                </div>
              )}
            </div>

            {/* Miniaturas clicáveis + opção Sem imagem */}
            <div className="flex items-center gap-2 overflow-x-auto pb-1">
              {validImages.map((img) => {
                const isSelected = activeImage?.url === img.url;
                return (
                  <button
                    key={img.url}
                    type="button"
                    onClick={() => setSelectedUrlOverride(img.url)}
                    title={img.alt}
                    className={`relative h-12 w-16 shrink-0 overflow-hidden rounded-xl border-2 transition ${
                      isSelected
                        ? 'border-orange-500 ring-2 ring-orange-400/40'
                        : 'border-slate-200 opacity-75 hover:opacity-100 dark:border-slate-700'
                    }`}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={`/api/image-proxy?url=${encodeURIComponent(img.url)}`}
                      alt={img.alt}
                      className="h-full w-full object-cover"
                    />
                  </button>
                );
              })}

              <button
                type="button"
                onClick={() => setSelectedUrlOverride(null)}
                className={`inline-flex h-12 shrink-0 items-center gap-1 rounded-xl border-2 px-3 text-[11px] font-bold transition ${
                  activeImage === null
                    ? 'border-orange-500 bg-orange-100 text-orange-800 dark:bg-orange-950 dark:text-orange-300'
                    : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-400'
                }`}
              >
                <ImageOff className="h-3.5 w-3.5" />
                <span>{t.posts.noMediaOption}</span>
              </button>
            </div>

            {activeImage && (
              <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                {t.posts.mediaHint}
              </p>
            )}
          </div>
        )}
      </div>

      {/* Rodapé do Card: Métricas + Ações de Cópia */}
      <div className="mt-4 space-y-3 border-t border-orange-100 pt-4 dark:border-slate-800">
        <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-slate-500 dark:text-slate-400">
          <span className="rounded-full bg-slate-100 px-2.5 py-1 dark:bg-slate-800">
            {activeText.length} {t.posts.charsLabel}
          </span>
          <span className="rounded-full bg-slate-100 px-2.5 py-1 dark:bg-slate-800">
            ~{activeReadSec} {t.posts.readTimeLabel}
          </span>
          <span className="rounded-full bg-slate-100 px-2.5 py-1 dark:bg-slate-800">
            {post.hashtags.length} {t.posts.hashtagsLabel}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={onCopy}
            className={`inline-flex flex-1 items-center justify-center gap-2 rounded-full px-5 py-3 text-sm font-bold text-white shadow-sm transition active:scale-[0.98] ${
              isCopied
                ? 'bg-emerald-600 hover:bg-emerald-700'
                : 'bg-gradient-to-r from-orange-600 to-orange-500 hover:from-orange-700 hover:to-orange-600'
            }`}
          >
            {isCopied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
            <span>{isCopied ? t.posts.copiedButton : t.posts.copyButton}</span>
            <kbd className="hidden rounded-full bg-black/20 px-2 py-0.5 text-[10px] font-bold sm:inline-block">
              {shortcutLabel}
            </kbd>
          </button>

          <a
            href="https://www.linkedin.com/feed/"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center gap-1.5 rounded-full border border-orange-200 bg-white px-4 py-3 text-xs font-bold text-slate-700 transition hover:border-orange-400 hover:bg-orange-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:border-orange-500"
          >
            <span>{t.posts.openLinkedIn}</span>
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
        </div>
      </div>
    </article>
  );
}
