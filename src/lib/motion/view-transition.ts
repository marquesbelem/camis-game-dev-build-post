import { flushSync } from 'react-dom';

type DocumentWithViewTransition = Document & {
  startViewTransition?: (callback: () => void) => {
    finished: Promise<void>;
    ready: Promise<void>;
    updateCallbackDone: Promise<void>;
  };
};

/**
 * Executa uma atualização de estado dentro da View Transitions API nativa quando
 * suportada e permitida (aba visível e sem `prefers-reduced-motion: reduce`).
 * Deve ser chamado apenas em handlers de interação do usuário (nunca em useEffect/render).
 */
export function runViewTransition(update: () => void): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    update();
    return;
  }

  const reducedMotion =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  if (document.hidden || reducedMotion) {
    update();
    return;
  }

  const doc = document as DocumentWithViewTransition;
  if (typeof doc.startViewTransition !== 'function') {
    update();
    return;
  }

  let didRun = false;
  try {
    doc.startViewTransition(() => {
      didRun = true;
      flushSync(update);
    });
  } catch {
    if (!didRun) {
      update();
    }
  }
}
