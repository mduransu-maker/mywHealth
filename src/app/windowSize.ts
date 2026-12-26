export type WindowSizePreset = "small" | "normal" | "large";

export interface WindowSizeMetrics {
  id: WindowSizePreset;
  label: string;
  width: number;
  scale: number;
}

export const WINDOW_SIZE_PRESETS: Record<WindowSizePreset, WindowSizeMetrics> = {
  small: { id: "small", label: "Klein", width: 300, scale: 300 / 360 },
  normal: { id: "normal", label: "Normal", width: 360, scale: 1 },
  large: { id: "large", label: "Groß", width: 410, scale: 410 / 360 },
};

export const WINDOW_SIZE_OPTIONS: WindowSizeMetrics[] = [
  WINDOW_SIZE_PRESETS.small,
  WINDOW_SIZE_PRESETS.normal,
  WINDOW_SIZE_PRESETS.large,
];

export function isWindowSizePreset(value: unknown): value is WindowSizePreset {
  return value === "small" || value === "normal" || value === "large";
}

export function windowSizeMetrics(preset: WindowSizePreset): WindowSizeMetrics {
  return WINDOW_SIZE_PRESETS[preset];
}

export function scaleWindowHeight(baseHeight: number, preset: WindowSizePreset): number {
  return Math.round(baseHeight * windowSizeMetrics(preset).scale);
}
