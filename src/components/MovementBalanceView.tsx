import type { MovementBalance } from "../engine/dailyProgress";
import type { WeekOverview } from "../engine/weeklyProgress";

interface MovementBalanceViewProps {
  balance: MovementBalance;
  week: WeekOverview;
  sampleData?: boolean;
}

export function MovementBalanceView({ balance, week, sampleData = false }: MovementBalanceViewProps) {
  const maxSessions = Math.max(1, ...week.days.map((day) => day.sessionsCompleted));
  const empty = week.sessionsCompleted === 0;

  return (
    <section className="movement-balance" aria-label="Bewegungsbilanz">
      {sampleData ? <p className="sample-banner">Beispieldaten</p> : null}
      <div className="balance-hero">
        <p className="week-caption">{week.caption}</p>
        <p>{balance.heroCaption}</p>
      </div>

      <div className={`week-bars ${empty ? "is-empty" : ""}`} aria-label="Diese Woche">
        {week.days.map((day) => (
          <div key={day.date} className={`week-bar ${day.isToday ? "is-today" : ""}`}>
            <span className="week-bar-track">
              <span
                className="week-bar-fill"
                style={{
                  height: empty
                    ? "10px"
                    : `${Math.max(10, (day.sessionsCompleted / maxSessions) * 56)}px`,
                }}
              />
            </span>
            <small>{day.weekday}</small>
            <em>{day.sessionsCompleted}</em>
          </div>
        ))}
      </div>
      {empty ? <p className="week-empty">Noch ruhig diese Woche.</p> : null}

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
