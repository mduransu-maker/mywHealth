interface AmbientOrbProps {
  kind: "walk" | "breath";
  playing: boolean;
  label: string;
  now: number;
}

export function AmbientOrb({ kind, playing, label, now }: AmbientOrbProps) {
  const cycle = kind === "breath" ? 10_000 : 2_400;
  const phase = playing ? (now % cycle) / cycle : 0.35;
  const inhale = kind === "breath" ? phase < 0.4 : phase < 0.5;
  const scale = kind === "breath" ? (inhale ? 0.78 + phase * 0.4 : 1.08 - (phase - 0.4) * 0.5) : 0.86 + Math.sin(phase * Math.PI) * 0.12;

  return (
    <div className={`ambient-orb is-${kind}`} role="img" aria-label={label}>
      <span
        className="ambient-orb-core"
        style={{ transform: `scale(${Math.max(0.72, Math.min(1.12, scale))})` }}
      />
      <span className="ambient-orb-glow" />
      {kind === "breath" ? <em>{inhale ? "Einatmen" : "Ausatmen"}</em> : <em>Gehen</em>}
    </div>
  );
}
