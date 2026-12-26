import { spawnSync } from "node:child_process";
import { readdirSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { exercises } from "../src/data/exercises";

describe("flow silhouette assets", () => {
  it("keeps every exercise frame as one warm-white silhouette family", () => {
    const python = process.platform === "win32" ? "python" : "python3";
    const result = spawnSync(python, [resolve("scripts/audit_flow_assets.py")], {
      encoding: "utf8",
    });
    expect(result.status, result.stderr || result.stdout).toBe(0);
    const report = JSON.parse(result.stdout) as {
      exercises: number;
      frames: number;
      issues: string[];
    };
    const folders = readdirSync(resolve("public/flow"), { withFileTypes: true }).filter((entry) =>
      entry.isDirectory(),
    );
    expect(report.issues).toEqual([]);
    expect(report.exercises).toBe(folders.length);
    expect(report.frames).toBeGreaterThanOrEqual(exercises.length * 2);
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
