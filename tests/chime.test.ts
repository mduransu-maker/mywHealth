import { afterEach, describe, expect, it, vi } from "vitest";
import { playChime, previewChime, resetAudioContextForTests, unlockAudio } from "../src/audio/chime";

class FakeAudioParam {
  value = 0;
  setValueAtTime(value: number) {
    this.value = value;
  }
  exponentialRampToValueAtTime(value: number) {
    this.value = value;
  }
}

class FakeOscillator {
  type = "sine";
  frequency = new FakeAudioParam();
  connect() {
    return this;
  }
  start() {}
  stop() {}
}

class FakeGain {
  gain = new FakeAudioParam();
  connect() {
    return this;
  }
}

class FakeAudioContext {
  state: AudioContextState = "suspended";
  currentTime = 0;
  destination = {};
  resume = vi.fn(async () => {
    this.state = "running";
  });
  createOscillator() {
    return new FakeOscillator();
  }
  createGain() {
    return new FakeGain();
  }
}

describe("chime", () => {
  afterEach(() => {
    resetAudioContextForTests();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("does not start audio when Ton is off", () => {
    const context = new FakeAudioContext();
    const createOscillator = vi.spyOn(context, "createOscillator");
    vi.stubGlobal("window", { AudioContext: function AudioContext() { return context; } });
    vi.stubGlobal("AudioContext", function AudioContext() { return context; });
    playChime(false);
    expect(createOscillator).not.toHaveBeenCalled();
  });

  it("unlocks a suspended AudioContext and plays the chime", async () => {
    const context = new FakeAudioContext();
    const createOscillator = vi.spyOn(context, "createOscillator");
    vi.stubGlobal("window", {
      AudioContext: function AudioContext() {
        return context;
      },
    });

    playChime(true);
    await vi.waitFor(() => {
      expect(context.resume).toHaveBeenCalled();
      expect(createOscillator).toHaveBeenCalled();
    });
  });

  it("plays a preview chime after unlocking audio", async () => {
    const context = new FakeAudioContext();
    const createOscillator = vi.spyOn(context, "createOscillator");
    vi.stubGlobal("window", {
      AudioContext: function AudioContext() {
        return context;
      },
    });

    await expect(unlockAudio()).resolves.toBe(true);
    previewChime();
    await vi.waitFor(() => {
      expect(createOscillator).toHaveBeenCalled();
    });
  });
});
