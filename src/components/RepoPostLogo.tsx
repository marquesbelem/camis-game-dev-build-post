'use client';

import React from 'react';

interface RepoPostLogoProps {
  subtitle: string;
  brandAlt: string;
}

export function RepoPostLogo({ subtitle, brandAlt }: RepoPostLogoProps) {
  return (
    <div className="flex items-center gap-3" aria-label={brandAlt}>
      {/* Símbolo vetorial exclusivo para devs: contêiner Scratch Orange + colchetes de código + grafo de branch */}
      <svg
        viewBox="0 0 48 48"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="h-10 w-10 shrink-0 rounded-[14px] shadow-sm shadow-orange-600/20"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="repopost-grad" x1="0" y1="0" x2="48" y2="48" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#EA580C" />
            <stop offset="100%" stopColor="#F97316" />
          </linearGradient>
        </defs>
        <rect width="48" height="48" rx="14" fill="url(#repopost-grad)" />
        {/* Colchetes de código < > */}
        <path
          d="M15 17L9.5 24L15 31"
          stroke="#FFFFFF"
          strokeWidth="2.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M33 17L38.5 24L33 31"
          stroke="#FFFFFF"
          strokeWidth="2.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {/* Grafo de branch / commit */}
        <path
          d="M21 31V17"
          stroke="#FFFFFF"
          strokeWidth="2.5"
          strokeLinecap="round"
        />
        <path
          d="M21 27C21 23.5 27 23.5 27 19"
          stroke="#FDE047"
          strokeWidth="2.5"
          strokeLinecap="round"
        />
        <circle cx="21" cy="31.5" r="2.6" fill="#FFFFFF" />
        <circle cx="21" cy="16.5" r="2.6" fill="#FFFFFF" />
        <circle cx="27" cy="18.5" r="2.8" fill="#FDE047" />
      </svg>

      <div className="leading-tight">
        <div className="flex items-center gap-1.5">
          <span className="font-display text-base tracking-tight text-slate-900 sm:text-lg dark:text-white">
            Repo<span className="text-orange-600 dark:text-orange-400">Post</span>
          </span>
          <span className="rounded-full border border-orange-200 bg-orange-100 px-2 py-0.5 font-mono text-[10px] font-bold text-orange-800 dark:border-orange-500/40 dark:bg-orange-950/70 dark:text-orange-300">
            &lt;/dev&gt;
          </span>
        </div>
        <p className="hidden text-xs font-semibold text-slate-500 sm:block dark:text-slate-400">
          {subtitle}
        </p>
      </div>
    </div>
  );
}
