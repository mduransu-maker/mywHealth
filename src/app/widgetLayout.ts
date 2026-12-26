import type { WindowSizePreset } from "./windowSize";
import { scaleWindowHeight, windowSizeMetrics } from "./windowSize";
import type { ExerciseMode } from "../data/types";
import type { SessionStatus } from "../engine/sessionEngine";
import type { PlatformAdapter } from "../platform/types";

export const WINDOW_WIDTH = 360;
export const COLLAPSE_DELAY_MS = 450;
export const CHROME_TRANSITION_MS = 260;
export const WINDOW_SHRINK_DELAY_MS = 280;

export const WINDOW_HEIGHT = {
  idle: 348,
  movementBalance: 548,
  completed: 300,
  runningCollapsed: 372,
  runningExpanded: 472,
  settingsDesk: 1020,
  settingsTraining: 1140,
  settingsExercises: 640,
} as const;

export type WidgetChrome = "collapsed" | "expanded";
export type WidgetLayoutName =
  | "idle"
  | "movement-balance"
  | "completed"
  | "running-collapsed"
  | "running-expanded"
  | "settings-desk"
  | "settings-training"
  | "settings-exercises";

export interface WidgetLayoutInput {
  status: SessionStatus;
  settingsOpen: boolean;
  hovered: boolean;
  mode: ExerciseMode;
  windowSize?: WindowSizePreset;
  balanceOpen?: boolean;
  exerciseManagerOpen?: boolean;
}

export interface WidgetLayout {
  name: WidgetLayoutName;
  chrome: WidgetChrome;
  width: number;
  height: number;
  scale: number;
  showSessionControls: boolean;
}

export function shouldCollapseRunningControls(
  status: SessionStatus,
  settingsOpen: boolean,
  hovered: boolean,
): boolean {
  return status === "running" && !settingsOpen && !hovered;
}

function layoutSize(
  preset: WindowSizePreset,
  height: number,
): Pick<WidgetLayout, "width" | "height" | "scale"> {
  const metrics = windowSizeMetrics(preset);
  return {
    width: metrics.width,
    height: scaleWindowHeight(height, preset),
    scale: metrics.scale,
  };
}

export function resolveWidgetLayout(input: WidgetLayoutInput): WidgetLayout {
  const preset = input.windowSize ?? "normal";

  if (input.balanceOpen) {
    return {
      name: "movement-balance",
      chrome: "expanded",
      ...layoutSize(preset, WINDOW_HEIGHT.movementBalance),
      showSessionControls: false,
    };
  }

  if (input.settingsOpen) {
    if (input.exerciseManagerOpen) {
      return {
        name: "settings-exercises",
        chrome: "expanded",
        ...layoutSize(preset, WINDOW_HEIGHT.settingsExercises),
        showSessionControls: false,
      };
    }
    const training = input.mode === "training";
    return {
      name: training ? "settings-training" : "settings-desk",
      chrome: "expanded",
      ...layoutSize(preset, training ? WINDOW_HEIGHT.settingsTraining : WINDOW_HEIGHT.settingsDesk),
      showSessionControls: false,
    };
  }

  if (input.status === "completed") {
    return {
      name: "completed",
      chrome: "expanded",
      ...layoutSize(preset, WINDOW_HEIGHT.completed),
      showSessionControls: false,
    };
  }

  if (input.status === "idle" || input.status === "stopped") {
    return {
      name: "idle",
      chrome: "expanded",
      ...layoutSize(preset, WINDOW_HEIGHT.idle),
      showSessionControls: true,
    };
  }

  const collapsed = shouldCollapseRunningControls(input.status, input.settingsOpen, input.hovered);
  return {
    name: collapsed ? "running-collapsed" : "running-expanded",
    chrome: collapsed ? "collapsed" : "expanded",
    ...layoutSize(
      preset,
      collapsed ? WINDOW_HEIGHT.runningCollapsed : WINDOW_HEIGHT.runningExpanded,
    ),
    showSessionControls: !collapsed,
  };
}

export function windowResizePhase(
  currentHeight: number,
  nextHeight: number,
  currentWidth = 0,
  nextWidth = 0,
): "immediate" | "after-chrome" {
  if (nextWidth > currentWidth || nextHeight > currentHeight) {
    return "immediate";
  }
  return nextHeight < currentHeight || nextWidth < currentWidth ? "after-chrome" : "immediate";
}

export async function applyWindowLayout(
  platform: PlatformAdapter,
  layout: WidgetLayout,
): Promise<void> {
  await platform.setWindowSize(layout.width, layout.height);
}
