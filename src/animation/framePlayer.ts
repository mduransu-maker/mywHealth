export const DEFAULT_FRAME_SEQUENCE = [0, 1, 2, 1] as const;
export const DEFAULT_FRAME_DURATION_MS = 1100;
export const DEFAULT_CROSSFADE_MS = 240;

export interface FramePlayback {
  from: number;
  to: number;
  mix: number;
}

export function sequenceStep(elapsedMs: number, frameDurationMs: number, sequenceLength: number): number {
  if (frameDurationMs <= 0 || sequenceLength <= 0) {
    return 0;
  }
  return Math.floor(Math.max(0, elapsedMs) / frameDurationMs) % sequenceLength;
}

export function framePlayback(
  elapsedMs: number,
  options?: {
    sequence?: readonly number[];
    frameDurationMs?: number;
    crossfadeMs?: number;
    playing?: boolean;
    frozenElapsedMs?: number;
  },
): FramePlayback {
  const sequence = options?.sequence ?? DEFAULT_FRAME_SEQUENCE;
  const frameDurationMs = options?.frameDurationMs ?? DEFAULT_FRAME_DURATION_MS;
  const crossfadeMs = Math.min(options?.crossfadeMs ?? DEFAULT_CROSSFADE_MS, frameDurationMs);
  const playing = options?.playing ?? true;
  const time = playing ? elapsedMs : (options?.frozenElapsedMs ?? elapsedMs);

  if (sequence.length === 0) {
    return { from: 0, to: 0, mix: 0 };
  }

  const step = sequenceStep(time, frameDurationMs, sequence.length);
  const from = sequence[step] ?? 0;
  const to = sequence[(step + 1) % sequence.length] ?? from;
  const local = frameDurationMs <= 0 ? 0 : Math.max(0, time) % frameDurationMs;
  const fadeStart = frameDurationMs - crossfadeMs;
  const mix = !playing || local < fadeStart || crossfadeMs <= 0 ? 0 : (local - fadeStart) / crossfadeMs;

  return { from, to, mix: Math.min(1, Math.max(0, mix)) };
}

export function frameSequenceLabels(sequence: readonly number[] = DEFAULT_FRAME_SEQUENCE): number[] {
  return [...sequence, sequence[0] ?? 0];
}
