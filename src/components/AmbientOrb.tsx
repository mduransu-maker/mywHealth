interface AmbientOrbProps {
  kind: "walk" | "breath" | "gaze";
  playing: boolean;
  label: string;
  now: number;
}

export function AmbientOrb({ kind, playing, label, now }: AmbientOrbProps) {
  if (kind === "breath") {
    const cycle = 10_000;
    const t = playing ? (now % cycle) / cycle : 0.2;
    const inhale = t < 0.4;
    const local = inhale ? t / 0.4 : (t - 0.4) / 0.6;
    const eased = 0.5 - Math.cos(local * Math.PI) / 2;
    const scale = inhale ? 0.72 + eased * 0.38 : 1.1 - eased * 0.38;
    return (
      <div className="ambient-orb is-breath" role="img" aria-label={label}>
        <span className="ambient-orb-ring" style={{ transform: `scale(${scale})` }} />
        <span className="ambient-orb-core" style={{ transform: `scale(${scale})` }} />
        <em className="ambient-orb-caption">{inhale ? "Einatmen" : "Ausatmen"}</em>
      </div>
    );
  }

  const cycle = kind === "gaze" ? 4_000 : 2_400;
  const phase = playing ? (now % cycle) / cycle : 0.35;
  const scale = 0.88 + Math.sin(phase * Math.PI) * 0.1;

  return (
    <div className={`ambient-orb is-${kind}`} role="img" aria-label={label}>
      <span className="ambient-orb-core" style={{ transform: `scale(${scale})` }} />
      <span className="ambient-orb-glow" />
      <em>{kind === "gaze" ? "Weit schauen" : "Gehen"}</em>
    </div>
  );
}
