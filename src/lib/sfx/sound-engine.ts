export type SfxEvent =
  | 'clique'
  | 'toggle_on'
  | 'toggle_off'
  | 'xp'
  | 'level_up'
  | 'conquista'
  | 'moeda';

export function playSfx(event: SfxEvent, enabled: boolean, forcePlay = false): void {
  if (typeof window === 'undefined') return;
  if (!enabled && !forcePlay) return;

  try {
    const audio = new Audio(`/sfx/suave/${event}.ogg`);
    audio.volume = 0.45;

    const playPromise = audio.play();
    if (playPromise && typeof playPromise.catch === 'function') {
      playPromise.catch(() => {
        try {
          const wavAudio = new Audio(`/sfx/suave/${event}.wav`);
          wavAudio.volume = 0.45;
          void wavAudio.play().catch(() => {
            // Falha segura silenciosa
          });
        } catch {
          // Falha segura silenciosa
        }
      });
    }
  } catch {
    // Falha segura silenciosa
  }
}
