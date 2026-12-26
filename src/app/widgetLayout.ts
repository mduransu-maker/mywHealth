import type { ExerciseMode } from "../data/types";
import type { SessionStatus } from "../engine/sessionEngine";
import type { PlatformAdapter } from "../platform/types";

export const WINDOW_WIDTH = 360;
export const COLLAPSE_DELAY_MS = 450;
export const CHROME_TRANSITION_MS = 260;
export const WINDOW_SHRINK_DELAY_MS = 280;

export const WINDOW_HEIGHT = {
  idle: 348,
  completed: 300,
  runningCollapsed: 372,
  runningExpanded: 472,
  settingsDesk: 504,
  settingsTraining: 530,
} as const;

export type WidgetChrome = "collapsed" | "expanded";
export type WidgetLayoutName =
  | "idle"
  | "completed"
  | "running-collapsed"
  | "running-expanded"
  | "settings-desk"
  | "settings-training";

export interface WidgetLayoutInput {
  status: SessionStatus;
  settingsOpen: boolean;
  hovered: boolean;
  mode: ExerciseMode;
}

export interface WidgetLayout {
  name: WidgetLayoutName;
  chrome: WidgetChrome;
  width: number;
  height: number;
  showSessionControls: boolean;
}

export function shouldCollapseRunningControls(
  status: SessionStatus,
  settingsOpen: boolean,
  hovered: boolean,
): boolean {
  return status === "running" && !settingsOpen && !hovered;
}

export function resolveWidgetLayout(input: WidgetLayoutInput): WidgetLayout {
  if (input.settingsOpen) {
    const training = input.mode === "training";
    return {
      name: training ? "settings-training" : "settings-desk",
      chrome: "expanded",
      width: WINDOW_WIDTH,
      height: training ? WINDOW_HEIGHT.settingsTraining : WINDOW_HEIGHT.settingsDesk,
      showSessionControls: false,
    };
  }

  if (input.status === "completed") {
    return {
      name: "completed",
      chrome: "expanded",
      width: WINDOW_WIDTH,
      height: WINDOW_HEIGHT.completed,
      showSessionControls: false,
    };
  }

  if (input.status === "idle" || input.status === "stopped") {
    return {
      name: "idle",
      chrome: "expanded",
      width: WINDOW_WIDTH,
      height: WINDOW_HEIGHT.idle,
      showSessionControls: true,
    };
  }

  const collapsed = shouldCollapseRunningControls(input.status, input.settingsOpen, input.hovered);
  return {
    name: collapsed ? "running-collapsed" : "running-expanded",
    chrome: collapsed ? "collapsed" : "expanded",
    width: WINDOW_WIDTH,
    height: collapsed ? WINDOW_HEIGHT.runningCollapsed : WINDOW_HEIGHT.runningExpanded,
    showSessionControls: !collapsed,
  };
}

export function windowResizePhase(
  currentHeight: number,
  nextHeight: number,
): "immediate" | "after-chrome" {
  return nextHeight < currentHeight ? "after-chrome" : "immediate";
}

export async function applyWindowLayout(
  platform: PlatformAdapter,
  layout: WidgetLayout,
): Promise<void> {
  await platform.setWindowSize(layout.width, layout.height);
}
