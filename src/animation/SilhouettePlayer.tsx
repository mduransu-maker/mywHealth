import { useEffect, useRef, useState } from "react";
import type { ExerciseAnimation } from "../data/types";
import { DEFAULT_CROSSFADE_MS, framePlayback } from "./framePlayer";

interface SilhouettePlayerProps {
  animation: ExerciseAnimation;
  playing: boolean;
  label: string;
}

export function SilhouettePlayer({ animation, playing, label }: SilhouettePlayerProps) {
  const [elapsedMs, setElapsedMs] = useState(0);
  const elapsedRef = useRef(0);
  const lastFrameRef = useRef<number | null>(null);
  const reduceMotion =
    typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  useEffect(() => {
    elapsedRef.current = 0;
    lastFrameRef.current = null;
    setElapsedMs(0);
  }, [animation.sourceId]);

  useEffect(() => {
    animation.frames.forEach((src) => {
      const image = new Image();
      image.src = src;
    });
  }, [animation.frames]);

  useEffect(() => {
    let frame = 0;
    const tick = (now: number) => {
      if (playing && !reduceMotion) {
        if (lastFrameRef.current !== null) {
          elapsedRef.current += now - lastFrameRef.current;
        }
        lastFrameRef.current = now;
        setElapsedMs(elapsedRef.current);
      } else {
        lastFrameRef.current = now;
      }
      frame = window.requestAnimationFrame(tick);
    };
    frame = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(frame);
  }, [playing, reduceMotion]);

  const playback = reduceMotion
    ? { from: 0, to: 0, mix: 0 }
    : framePlayback(elapsedMs, {
        sequence: animation.sequence,
        frameDurationMs: animation.frameDurationMs,
        crossfadeMs: DEFAULT_CROSSFADE_MS,
        playing,
        frozenElapsedMs: elapsedRef.current,
      });

  return (
    <div className="silhouette-player" role="img" aria-label={label}>
      {animation.frames.map((src, index) => {
        let opacity = 0;
        if (index === playback.from) {
          opacity = 1 - playback.mix;
        }
        if (index === playback.to) {
          opacity = Math.max(opacity, playback.mix);
        }
        return (
          <img
            key={src}
            src={src}
            alt=""
            draggable={false}
            className="silhouette-frame"
            style={{ opacity }}
          />
        );
      })}
    </div>
  );
}
