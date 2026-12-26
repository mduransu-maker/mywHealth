let context: AudioContext | null = null;

export function resetAudioContextForTests(): void {
  context = null;
}

type AudioContextCtor = typeof AudioContext;

function audioContextConstructor(): AudioContextCtor | null {
  if (typeof window === "undefined") {
    return null;
  }
  return (
    window.AudioContext ||
    (window as Window & { webkitAudioContext?: AudioContextCtor }).webkitAudioContext ||
    null
  );
}

function audioContext(): AudioContext | null {
  const Ctor = audioContextConstructor();
  if (!Ctor) {
    return null;
  }
  context ??= new Ctor();
  return context;
}

export async function unlockAudio(): Promise<boolean> {
  const ctx = audioContext();
  if (!ctx) {
    return false;
  }
  if (ctx.state === "suspended") {
    try {
      await ctx.resume();
    } catch {
      return false;
    }
  }
  return ctx.state === "running";
}

function tone(
  ctx: AudioContext,
  frequency: number,
  startAt: number,
  duration: number,
  peak: number,
): void {
  const oscillator = ctx.createOscillator();
  const gain = ctx.createGain();
  oscillator.type = "sine";
  oscillator.frequency.setValueAtTime(frequency, startAt);
  gain.gain.setValueAtTime(0.0001, startAt);
  gain.gain.exponentialRampToValueAtTime(peak, startAt + 0.018);
  gain.gain.exponentialRampToValueAtTime(0.0001, startAt + duration);
  oscillator.connect(gain);
  gain.connect(ctx.destination);
  oscillator.start(startAt);
  oscillator.stop(startAt + duration + 0.02);
}

function playNotes(ctx: AudioContext): void {
  const now = ctx.currentTime;
  tone(ctx, 880, now, 0.22, 0.18);
  tone(ctx, 1318.5, now + 0.09, 0.28, 0.14);
}

export function playChime(enabled: boolean): void {
  if (!enabled) {
    return;
  }
  const ctx = audioContext();
  if (!ctx) {
    return;
  }

  const start = () => {
    if (ctx.state === "running") {
      playNotes(ctx);
    }
  };

  if (ctx.state === "suspended") {
    void ctx.resume().then(start).catch(() => undefined);
    return;
  }
  start();
}

export function previewChime(): void {
  void unlockAudio().then((ready) => {
    if (ready) {
      playChime(true);
    }
  });
}
