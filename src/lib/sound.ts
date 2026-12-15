/**
 * Tiny WebAudio chime for new-mail notifications. No assets required and it
 * fails silently when audio is unavailable or blocked by autoplay policy.
 */

let ctx: AudioContext | null = null;

function getCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  try {
    if (!ctx) {
      const Ctor =
        window.AudioContext ??
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return null;
      ctx = new Ctor();
    }
    if (ctx.state === 'suspended') void ctx.resume().catch(() => undefined);
    return ctx;
  } catch {
    return null;
  }
}

function tone(audio: AudioContext, freq: number, start: number, duration: number, gainValue: number): void {
  const osc = audio.createOscillator();
  const gain = audio.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(freq, start);
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(gainValue, start + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  osc.connect(gain);
  gain.connect(audio.destination);
  osc.start(start);
  osc.stop(start + duration + 0.02);
}

/** Friendly two-note "ding-dong" (BILIONMAIL arrival chime). */
export function playChime(volume = 0.09): void {
  const audio = getCtx();
  if (!audio) return;
  const now = audio.currentTime + 0.01;
  tone(audio, 880, now, 0.22, volume); // A5
  tone(audio, 1318.5, now + 0.12, 0.34, volume * 0.9); // E6
}

/** Soft tick used when copying a code. */
export function playTick(volume = 0.05): void {
  const audio = getCtx();
  if (!audio) return;
  tone(audio, 1046.5, audio.currentTime + 0.01, 0.09, volume);
}

/** Unlock audio on the first user gesture (mobile browsers). */
export function primeAudio(): void {
  getCtx();
}
