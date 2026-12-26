import type { ReactNode } from "react";
import { formatRingCountdown } from "../engine/time";

interface CountdownRingProps {
  remainingMs: number;
  durationMs: number;
  children: ReactNode;
}

const RADIUS = 122;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

export function CountdownRing({ remainingMs, durationMs, children }: CountdownRingProps) {
  const progress = durationMs <= 0 ? 0 : Math.min(1, Math.max(0, remainingMs / durationMs));
  const offset = CIRCUMFERENCE * (1 - progress);

  return (
    <div className="hero">
      <div className="countdown-ring">
        <svg viewBox="0 0 268 268" aria-hidden="true">
          <circle className="ring-track" cx="134" cy="134" r={RADIUS} />
          <circle
            className="ring-value"
            cx="134"
            cy="134"
            r={RADIUS}
            strokeDasharray={CIRCUMFERENCE}
            strokeDashoffset={offset}
          />
        </svg>
        <div className="ring-core">{children}</div>
      </div>
      <div className="ring-time">{formatRingCountdown(remainingMs)}</div>
    </div>
  );
}
