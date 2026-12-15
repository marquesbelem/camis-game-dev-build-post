import { afterEach, describe, expect, it, vi } from 'vitest';
import { runViewTransition } from '@/lib/motion/view-transition';

const originalWindow = globalThis.window;
const originalDocument = globalThis.document;

function restoreGlobals() {
  if (originalWindow === undefined) {
    // @ts-expect-error test cleanup for node environment
    delete globalThis.window;
  } else {
    globalThis.window = originalWindow;
  }

  if (originalDocument === undefined) {
    // @ts-expect-error test cleanup for node environment
    delete globalThis.document;
  } else {
    globalThis.document = originalDocument;
  }
}

describe('runViewTransition', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    restoreGlobals();
  });

  it('executes update directly when startViewTransition is unavailable', () => {
    globalThis.window = {
      matchMedia: () => ({ matches: false }),
    } as unknown as Window & typeof globalThis;
    globalThis.document = {
      hidden: false,
    } as unknown as Document;

    const update = vi.fn();
    runViewTransition(update);

    expect(update).toHaveBeenCalledTimes(1);
  });

  it('skips startViewTransition and runs update immediately when prefers-reduced-motion is active', () => {
    const startViewTransition = vi.fn((cb: () => void) => {
      cb();
    });
    globalThis.window = {
      matchMedia: (query: string) => ({
        matches: query === '(prefers-reduced-motion: reduce)',
      }),
    } as unknown as Window & typeof globalThis;
    globalThis.document = {
      hidden: false,
      startViewTransition,
    } as unknown as Document;

    const update = vi.fn();
    runViewTransition(update);

    expect(startViewTransition).not.toHaveBeenCalled();
    expect(update).toHaveBeenCalledTimes(1);
  });

  it('skips startViewTransition when document.hidden is true', () => {
    const startViewTransition = vi.fn((cb: () => void) => {
      cb();
    });
    globalThis.window = {
      matchMedia: () => ({ matches: false }),
    } as unknown as Window & typeof globalThis;
    globalThis.document = {
      hidden: true,
      startViewTransition,
    } as unknown as Document;

    const update = vi.fn();
    runViewTransition(update);

    expect(startViewTransition).not.toHaveBeenCalled();
    expect(update).toHaveBeenCalledTimes(1);
  });

  it('invokes document.startViewTransition and executes update when supported and permitted', () => {
    const startViewTransition = vi.fn((cb: () => void) => {
      cb();
      return {
        finished: Promise.resolve(),
        ready: Promise.resolve(),
        updateCallbackDone: Promise.resolve(),
      };
    });
    globalThis.window = {
      matchMedia: () => ({ matches: false }),
    } as unknown as Window & typeof globalThis;
    globalThis.document = {
      hidden: false,
      startViewTransition,
    } as unknown as Document;

    const update = vi.fn();
    runViewTransition(update);

    expect(startViewTransition).toHaveBeenCalledTimes(1);
    expect(update).toHaveBeenCalledTimes(1);
  });
});
