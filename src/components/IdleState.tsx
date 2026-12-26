import { BODY_REGIONS, type MovementBalance, type OrbBalanceView } from "../engine/dailyProgress";
import type { AppSettings } from "../data/settings";

interface IdleStateProps {
  settings: AppSettings;
  pausedToday: boolean;
  balance: MovementBalance;
  balanceView: OrbBalanceView;
  onToggleBalance: () => void;
}

const EQUIPMENT_LABEL = {
  none: "Ohne Geräte",
  band: "Band",
  dumbbells: "Hanteln",
  both: "Band und Hanteln",
} as const;

export function IdleState({
  settings,
  pausedToday,
  balance,
  balanceView,
  onToggleBalance,
}: IdleStateProps) {
  const summary =
    settings.mode === "desk"
      ? `${settings.desk.durationMinutes} Min · Schreibtisch`
      : `${settings.training.durationMinutes} Min · ${EQUIPMENT_LABEL[settings.training.equipment]}`;
  const expanded = balanceView === "balance";

  return (
    <section className={`idle-state ${expanded ? "is-balance-open" : ""}`}>
      {expanded ? (
        <button
          type="button"
          className="balance-card"
          onClick={onToggleBalance}
          aria-label="Tagesbilanz schließen"
        >
          <span className="balance-kicker">Tagesbilanz</span>
          <strong>{balance.summary}</strong>
          <span className="balance-regions">
            {BODY_REGIONS.map((region) => (
              <span
                key={region}
                className={`balance-region ${balance.coveredAreas.includes(region) ? "is-covered" : ""}`}
              >
                {region}
              </span>
            ))}
          </span>
          <span
            className="balance-close"
            aria-hidden="true"
            onClick={(event) => {
              event.stopPropagation();
              onToggleBalance();
            }}
          >
            ×
          </span>
        </button>
      ) : (
        <>
          <button
            type="button"
            className="idle-mark"
            aria-label="Tagesbilanz anzeigen"
            onClick={onToggleBalance}
          >
            <span />
          </button>
          <h1>MicroFit</h1>
          <p>{pausedToday ? "Heute pausiert" : summary}</p>
        </>
      )}
    </section>
  );
}
