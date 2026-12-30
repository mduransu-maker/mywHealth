import type { MovementBalance } from "../engine/dailyProgress";
import type { WeekOverview } from "../engine/weeklyProgress";

interface MovementBalanceViewProps {
  balance: MovementBalance;
  week: WeekOverview;
}

const RADIUS = 54;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

export function MovementBalanceView({ balance, week }: MovementBalanceViewProps) {
  const ratio =
    balance.enabledCount <= 0 ? 0 : Math.min(1, balance.completedCount / balance.enabledCount);
  const offset = CIRCUMFERENCE * (1 - ratio);
  const maxSessions = Math.max(1, ...week.days.map((day) => day.sessionsCompleted));

  return (
    <section className="movement-balance" aria-label="Bewegungsbilanz">
      <div className="balance-hero">
        <div className="balance-ring">
          <svg viewBox="0 0 128 128" aria-hidden="true">
            <circle className="ring-track" cx="64" cy="64" r={RADIUS} />
            <circle
              className="ring-value"
              cx="64"
              cy="64"
              r={RADIUS}
              strokeDasharray={CIRCUMFERENCE}
              strokeDashoffset={offset}
            />
          </svg>
          <div className="balance-ring-core">
            <strong>
              {balance.completedCount} / {balance.enabledCount}
            </strong>
          </div>
        </div>
        <p>{balance.heroCaption}</p>
        <p className="week-caption">{week.caption}</p>
      </div>

      <div className="week-bars" aria-label="Diese Woche">
        {week.days.map((day) => (
          <div key={day.date} className={`week-bar ${day.isToday ? "is-today" : ""}`}>
            <span
              className="week-bar-fill"
              style={{ height: `${Math.max(8, (day.sessionsCompleted / maxSessions) * 42)}px` }}
            />
            <small>{day.weekday}</small>
          </div>
        ))}
      </div>

      <div className="balance-region-list">
        {balance.regions.map((region) => (
          <div key={region.region} className={`balance-region-row ${region.covered ? "is-covered" : ""}`}>
            <div className="balance-region-meta">
              <span>{region.region}</span>
              <span className={`balance-region-dot ${region.covered ? "is-covered" : ""}`} aria-hidden="true">
                {region.covered ? "✓" : ""}
              </span>
            </div>
            <div className="balance-region-track" aria-hidden="true">
              <div
                className="balance-region-fill"
                style={{ width: `${Math.round(region.ratio * 100)}%` }}
              />
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
