'use client';

import React, { useEffect, useRef } from 'react';
import { ToastContainer } from '@/components/ToastContainer';
import { useAppPreferences } from '@/contexts/AppPreferencesContext';
import { useProgression } from '@/contexts/ProgressionContext';
import { MascotSvg } from './MascotSvg';

/**
 * Global non-intrusive visual progression layer:
 * 1. Evolving Game-Stage Background (perspective grid + ambient tier orbs + HUD corners)
 * 2. Single passive pointer/touch delegation controller (--spot-x, --spot-y, .is-touch-pressed, .is-touch-glow)
 * 3. Cursor companion mini-avatar follower (fine pointer + cursorFx + no reduced motion)
 * 4. Floating +XP foil pills & celebration particles + accessible ToastContainer
 */
export function VisualProgressionLayer() {
  const { t } = useAppPreferences();
  const { activeTierIndex, state, floatingPills, toasts } = useProgression();

  const followerRef = useRef<HTMLDivElement | null>(null);
  const targetPosRef = useRef({ x: -120, y: -120, visible: false });
  const currentPosRef = useRef({ x: -120, y: -120 });

  useEffect(() => {
    const isReducedMotion = () =>
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const isFinePointer = () =>
      window.matchMedia('(hover: hover) and (pointer: fine)').matches;

    let activeTouchEl: HTMLElement | null = null;
    let touchStartX = 0;
    let touchStartY = 0;
    let touchDownAt = 0;
    let releaseTimer: number | null = null;
    let rafId = 0;

    const stopFollowerLoop = () => {
      if (rafId !== 0) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
    };

    const hideFollower = () => {
      targetPosRef.current.visible = false;
      stopFollowerLoop();
      if (followerRef.current) {
        followerRef.current.style.opacity = '0';
      }
    };

    const stepFollower = () => {
      rafId = 0;
      const el = followerRef.current;
      const target = targetPosRef.current;

      if (
        !el ||
        !target.visible ||
        document.hidden ||
        !state.cursorFx ||
        !isFinePointer() ||
        isReducedMotion()
      ) {
        if (el) el.style.opacity = '0';
        return;
      }

      const dx = target.x - currentPosRef.current.x;
      const dy = target.y - currentPosRef.current.y;
      currentPosRef.current.x += dx * 0.22;
      currentPosRef.current.y += dy * 0.22;

      el.style.transform = `translate3d(${Math.round(currentPosRef.current.x)}px, ${Math.round(
        currentPosRef.current.y
      )}px, 0)`;
      el.style.opacity = '0.9';

      if (Math.abs(dx) >= 0.25 || Math.abs(dy) >= 0.25) {
        rafId = window.requestAnimationFrame(stepFollower);
      }
    };

    const startFollowerLoop = () => {
      if (rafId === 0 && !document.hidden) {
        rafId = window.requestAnimationFrame(stepFollower);
      }
    };

    const clearTouchPress = (immediate = false) => {
      if (!activeTouchEl) return;
      const el = activeTouchEl;
      activeTouchEl = null;
      const elapsed = performance.now() - touchDownAt;
      const remaining = immediate ? 0 : Math.max(0, 90 - elapsed);
      if (releaseTimer !== null) {
        window.clearTimeout(releaseTimer);
      }
      if (remaining === 0) {
        el.classList.remove('is-touch-pressed');
      } else {
        releaseTimer = window.setTimeout(() => {
          el.classList.remove('is-touch-pressed');
        }, remaining);
      }
    };

    const syncVisibilityState = () => {
      const hidden = document.hidden;
      document.documentElement.classList.toggle('is-tab-hidden', hidden);
      if (hidden) {
        hideFollower();
        clearTouchPress(true);
      }
    };
    syncVisibilityState();

    const handlePointerMove = (e: PointerEvent) => {
      // Update cursor companion target on fine pointers when cursorFx is active
      if (!document.hidden && state.cursorFx && isFinePointer() && !isReducedMotion()) {
        targetPosRef.current = {
          x: e.clientX + 20,
          y: e.clientY + 20,
          visible: true,
        };
        startFollowerLoop();
      } else {
        hideFollower();
      }

      // Cancel touch press if user drags > 10px (scroll disambiguation)
      if (activeTouchEl && e.pointerType !== 'mouse') {
        const dx = e.clientX - touchStartX;
        const dy = e.clientY - touchStartY;
        if (dx * dx + dy * dy > 100) {
          clearTouchPress(true);
        }
      }

      // Single global delegation for --spot-x / --spot-y across nested cards/subcards
      if (!state.cursorFx) return;
      let el = e.target instanceof HTMLElement ? e.target : null;
      while (el && el !== document.body) {
        if (
          el.classList.contains('camis-surface-card') ||
          el.classList.contains('camis-hero-card') ||
          el.classList.contains('camis-subcard')
        ) {
          const rect = el.getBoundingClientRect();
          el.style.setProperty('--spot-x', `${Math.round(e.clientX - rect.left)}px`);
          el.style.setProperty('--spot-y', `${Math.round(e.clientY - rect.top)}px`);
        }
        el = el.parentElement;
      }
    };

    const handlePointerDown = (e: PointerEvent) => {
      const target = e.target instanceof HTMLElement ? e.target : null;
      if (!target) return;

      const interactive = target.closest(
        'button:not(:disabled), a[href], [role="button"], .camis-touch'
      ) as HTMLElement | null;

      if (interactive) {
        activeTouchEl = interactive;
        touchStartX = e.clientX;
        touchStartY = e.clientY;
        touchDownAt = performance.now();
        interactive.classList.add('is-touch-pressed');
      }

      if (e.pointerType !== 'mouse' && state.cursorFx) {
        const card = target.closest(
          '.camis-surface-card, .camis-subcard'
        ) as HTMLElement | null;
        if (card) {
          const rect = card.getBoundingClientRect();
          card.style.setProperty('--spot-x', `${Math.round(e.clientX - rect.left)}px`);
          card.style.setProperty('--spot-y', `${Math.round(e.clientY - rect.top)}px`);
          card.classList.add('is-touch-glow');
          window.setTimeout(() => {
            card.classList.remove('is-touch-glow');
          }, 240);
        }
      }
    };

    const handlePointerUp = () => clearTouchPress(false);
    const handlePointerCancel = () => clearTouchPress(true);
    const handlePointerLeaveDoc = () => {
      hideFollower();
      clearTouchPress(true);
    };

    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    window.addEventListener('pointerdown', handlePointerDown, { passive: true });
    window.addEventListener('pointerup', handlePointerUp, { passive: true });
    window.addEventListener('pointercancel', handlePointerCancel, { passive: true });
    document.addEventListener('mouseleave', handlePointerLeaveDoc, { passive: true });
    document.addEventListener('visibilitychange', syncVisibilityState);

    // Pause CSS animations outside viewport via single IntersectionObserver
    const observedSet = new WeakSet<Element>();
    const OFFSCREEN_SELECTOR =
      '.camis-surface-card, .camis-hero-card, .tier-foil-title, .camis-aura-spin, .camis-aura-spin-fast';

    let io: IntersectionObserver | null = null;
    let mo: MutationObserver | null = null;
    let scanRafId = 0;

    const registerAnimatedNodes = () => {
      scanRafId = 0;
      if (!io) return;
      const nodes = document.querySelectorAll(OFFSCREEN_SELECTOR);
      nodes.forEach((node) => {
        if (!observedSet.has(node)) {
          observedSet.add(node);
          io?.observe(node);
        }
      });
    };

    if (typeof IntersectionObserver !== 'undefined') {
      io = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            entry.target.classList.toggle('is-offscreen-paused', !entry.isIntersecting);
          }
        },
        { rootMargin: '64px' }
      );
      registerAnimatedNodes();

      if (typeof MutationObserver !== 'undefined' && document.body) {
        mo = new MutationObserver(() => {
          if (scanRafId === 0) {
            scanRafId = window.requestAnimationFrame(registerAnimatedNodes);
          }
        });
        mo.observe(document.body, { childList: true, subtree: true });
      }
    }

    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('pointercancel', handlePointerCancel);
      document.removeEventListener('mouseleave', handlePointerLeaveDoc);
      document.removeEventListener('visibilitychange', syncVisibilityState);
      stopFollowerLoop();
      if (scanRafId !== 0) window.cancelAnimationFrame(scanRafId);
      io?.disconnect();
      mo?.disconnect();
      if (releaseTimer !== null) window.clearTimeout(releaseTimer);
    };
  }, [state.cursorFx]);

  return (
    <>
      {/* Game-Stage Evolving Background */}
      <div className="camis-stage-bg pointer-events-none fixed inset-0 -z-10 overflow-hidden" aria-hidden="true">
        <div className="camis-orb camis-orb-1" />
        <div className="camis-orb camis-orb-2" />
        <div className="camis-game-grid" />
        <div className="camis-hud-corners" />
      </div>

      {/* Cursor Companion Mini-Avatar (hidden on touch devices & reduced motion) */}
      <div
        ref={followerRef}
        aria-hidden="true"
        className="cursor-pet pointer-events-none fixed left-0 top-0 z-40 opacity-0 transition-opacity duration-200"
      >
        <MascotSvg stage={activeTierIndex} size={26} />
      </div>

      {/* Floating +XP Foil Pills & Celebration Symbols */}
      {floatingPills.length > 0 && (
        <div className="pointer-events-none fixed inset-0 z-50 overflow-hidden" aria-hidden="true">
          {floatingPills.map((pill) => (
            <div
              key={pill.id}
              className="camis-float-xp fixed flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-extrabold shadow-lg"
              style={{
                left: Math.max(16, Math.min(pill.x - 36, (typeof window !== 'undefined' ? window.innerWidth : 1024) - 120)),
                top: Math.max(56, pill.y - 16),
                background: 'linear-gradient(135deg, var(--palette-badge-1), var(--palette-badge-2))',
                color: 'var(--palette-badge-fg)',
                border: '1.5px solid var(--tier-spark)',
                boxShadow: '0 6px 20px var(--tier-glow-strong)',
              }}
            >
              <span>{t.gamification.hud.xpGain.replace('{xp}', String(pill.amount))}</span>
              {state.cursorFx && pill.celebrationRank >= 1 && (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img src={pill.symbolUrl} alt="" width={14} height={14} className="h-3.5 w-3.5 object-contain" />
              )}
            </div>
          ))}
        </div>
      )}

      <ToastContainer toasts={toasts} />
    </>
  );
}
