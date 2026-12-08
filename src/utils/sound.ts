export type SoundKind = 'receive' | 'complete' | 'reject' | 'connect';

let audioCtx: AudioContext | null = null;

function getContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) {
    audioCtx = new Ctx();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

if (typeof window !== 'undefined') {
  const unlock = () => {
    try {
      const ctx = getContext();
      if (ctx && ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }
    } catch {
      // ignore
    }
    window.removeEventListener('touchstart', unlock);
    window.removeEventListener('pointerdown', unlock);
  };
  window.addEventListener('touchstart', unlock, { passive: true, once: true });
  window.addEventListener('pointerdown', unlock, { passive: true, once: true });
}

function playTone(
  ctx: AudioContext,
  freq: number,
  startOffset: number,
  duration: number,
  gainPeak = 0.08,
  type: OscillatorType = 'sine'
) {
  const now = ctx.currentTime + startOffset;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(gainPeak, now + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + duration + 0.02);
}

export function playNotificationSound(kind: SoundKind): void {
  try {
    const ctx = getContext();
    if (!ctx) return;

    switch (kind) {
      case 'connect':
        playTone(ctx, 523.25, 0, 0.12, 0.06);
        playTone(ctx, 659.25, 0.07, 0.16, 0.06);
        break;
      case 'receive':
        playTone(ctx, 587.33, 0, 0.14, 0.07);
        playTone(ctx, 880, 0.09, 0.22, 0.08);
        break;
      case 'complete':
        playTone(ctx, 523.25, 0, 0.14, 0.07);
        playTone(ctx, 659.25, 0.08, 0.14, 0.07);
        playTone(ctx, 783.99, 0.16, 0.28, 0.08);
        break;
      case 'reject':
        playTone(ctx, 311.13, 0, 0.14, 0.07, 'triangle');
        playTone(ctx, 233.08, 0.12, 0.22, 0.07, 'triangle');
        break;
    }
  } catch {
    // Ignore audio errors if blocked by browser autoplay policies
  }
}
