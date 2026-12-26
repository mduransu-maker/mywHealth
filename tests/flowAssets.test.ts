import { spawnSync } from "node:child_process";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { exercises } from "../src/data/exercises";

describe("flow silhouette assets", () => {
  it("keeps every exercise frame as one warm-white silhouette family", () => {
    const result = spawnSync("python3", [resolve("scripts/audit_flow_assets.py")], {
      encoding: "utf8",
    });
    expect(result.status, result.stderr || result.stdout).toBe(0);
    const report = JSON.parse(result.stdout) as {
      exercises: number;
      frames: number;
      issues: string[];
    };
    expect(report.issues).toEqual([]);
    expect(report.frames).toBe(exercises.length * 3);
  });

  it("includes the neck stretch that previously showed a dark face", () => {
    const neck = exercises.find((exercise) => exercise.animation.sourceId === "0716");
    expect(neck?.nameDe).toBe("Nackendehnung");
    expect(neck?.animation.frames).toEqual([
      "/flow/0716/frame-00.png",
      "/flow/0716/frame-01.png",
      "/flow/0716/frame-02.png",
    ]);
  });
});
