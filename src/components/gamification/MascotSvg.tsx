'use client';

import React from 'react';

interface MascotSvgProps {
  stage: number;
  size?: number;
  auraRank?: 0 | 1 | 2;
  className?: string;
}

/**
 * Evolving 6-stage Camis GameDev Code-Bot Mascot SVG.
 * Stage 0 (Bronze) -> Stage 5 (Legendary), styled via --tier-* and --accent tokens.
 */
export function MascotSvg({ stage, size = 48, auraRank = 0, className = '' }: MascotSvgProps) {
  const safeStage = Math.max(0, Math.min(5, stage));

  return (
    <div
      className={`relative inline-flex items-center justify-center shrink-0 ${className}`}
      style={{ width: size, height: size }}
      aria-hidden="true"
    >
      {auraRank >= 1 && (
        <span
          className={`pointer-events-none absolute inset-[-5px] rounded-full border-2 border-dashed ${
            auraRank === 2 ? 'camis-aura-spin-fast' : 'camis-aura-spin'
          }`}
          style={{
            borderColor: 'var(--tier-spark)',
            boxShadow: '0 0 12px var(--tier-glow)',
          }}
        />
      )}
      {auraRank === 2 && (
        <span
          className="pointer-events-none absolute inset-[-9px] rounded-full border opacity-60"
          style={{
            borderColor: 'var(--tier-secondary)',
          }}
        />
      )}

      <svg
        viewBox="0 0 64 64"
        width={size}
        height={size}
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="relative z-10 overflow-visible"
      >
        {/* Stage 3+ Platinum/Diamond/Legend Wings */}
        {safeStage >= 3 && (
          <g opacity={safeStage >= 4 ? 1 : 0.85}>
            <path
              d="M12 34L3 26L7 38L13 40Z"
              fill="var(--tier-secondary)"
              stroke="var(--tier-spark)"
              strokeWidth="1.4"
              strokeLinejoin="round"
            />
            <path
              d="M52 34L61 26L57 38L51 40Z"
              fill="var(--tier-secondary)"
              stroke="var(--tier-spark)"
              strokeWidth="1.4"
              strokeLinejoin="round"
            />
          </g>
        )}

        {/* Stage 4+ Diamond Prism Halo */}
        {safeStage >= 4 && (
          <ellipse
            cx="32"
            cy="10"
            rx="14"
            ry="3.5"
            stroke="var(--tier-spark)"
            strokeWidth="2"
            strokeDasharray="4 2"
          />
        )}

        {/* Stage 5 Legendary Crown */}
        {safeStage >= 5 && (
          <path
            d="M20 17L24 7L32 13L40 7L44 17Z"
            fill="var(--tier-spark)"
            stroke="var(--tier-primary)"
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
        )}

        {/* Stage 1+ Side Ears / Fins */}
        {safeStage >= 1 && (
          <>
            <rect
              x="9"
              y="26"
              width="5"
              height="14"
              rx="2.5"
              fill="var(--tier-secondary)"
              stroke="var(--tier-primary)"
              strokeWidth="1.5"
            />
            <rect
              x="50"
              y="26"
              width="5"
              height="14"
              rx="2.5"
              fill="var(--tier-secondary)"
              stroke="var(--tier-primary)"
              strokeWidth="1.5"
            />
          </>
        )}

        {/* Antenna (Stage 0-4) */}
        {safeStage < 5 && (
          <>
            <line
              x1="32"
              y1="17"
              x2="32"
              y2="10"
              stroke="var(--tier-primary)"
              strokeWidth="2.4"
              strokeLinecap="round"
            />
            {safeStage >= 2 ? (
              <polygon
                points="32,4 34.4,8.2 39,8.8 35.6,12 36.4,16.4 32,14.2 27.6,16.4 28.4,12 25,8.8 29.6,8.2"
                fill="var(--tier-spark)"
                stroke="var(--tier-primary)"
                strokeWidth="1.2"
              />
            ) : (
              <circle
                cx="32"
                cy="9"
                r="3.2"
                fill="var(--tier-spark)"
                stroke="var(--tier-primary)"
                strokeWidth="1.5"
              />
            )}
          </>
        )}

        {/* Bot Head / Body */}
        <rect
          x="14"
          y="17"
          width="36"
          height="33"
          rx="12"
          fill="var(--tier-primary)"
          stroke="var(--tier-tertiary)"
          strokeWidth="2.2"
        />

        {/* Visor */}
        <rect
          x="19"
          y="24"
          width="26"
          height="16"
          rx="7"
          fill="#0F172A"
          stroke={safeStage >= 2 ? 'var(--tier-spark)' : 'var(--tier-secondary)'}
          strokeWidth="1.6"
        />

        {/* Expressive Eyes */}
        {safeStage >= 4 ? (
          <>
            <path
              d="M25 32L27.5 29L30 32L27.5 35Z"
              fill="var(--tier-spark)"
            />
            <path
              d="M34 32L36.5 29L39 32L36.5 35Z"
              fill="var(--tier-spark)"
            />
          </>
        ) : (
          <>
            <circle cx="27" cy="31.5" r="2.6" fill="var(--tier-spark)" />
            <circle cx="37" cy="31.5" r="2.6" fill="var(--tier-spark)" />
          </>
        )}

        {/* Friendly Smile / Code Brackets */}
        <path
          d="M28 36.5C30 38.2 34 38.2 36 36.5"
          stroke="#FFFFFF"
          strokeWidth="1.8"
          strokeLinecap="round"
        />

        {/* Chest Core Badge */}
        <rect
          x="24"
          y="44"
          width="16"
          height="4.5"
          rx="2.25"
          fill="var(--tier-spark)"
          opacity="0.92"
        />
      </svg>
    </div>
  );
}
