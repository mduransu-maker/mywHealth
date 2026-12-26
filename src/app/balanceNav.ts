export type BalanceOrigin = "idle" | "settings";

export interface BalanceNavState {
  settingsOpen: boolean;
  balanceOrigin: BalanceOrigin | null;
}

export function isBalanceOpen(state: BalanceNavState): boolean {
  return state.balanceOrigin !== null;
}

export function openBalanceFromIdle(): BalanceNavState {
  return { settingsOpen: false, balanceOrigin: "idle" };
}

export function openBalanceFromSettings(): BalanceNavState {
  return { settingsOpen: true, balanceOrigin: "settings" };
}

export function closeBalance(state: BalanceNavState): BalanceNavState {
  if (state.balanceOrigin === "settings") {
    return { settingsOpen: true, balanceOrigin: null };
  }
  return { settingsOpen: false, balanceOrigin: null };
}

export function closeSettings(): BalanceNavState {
  return { settingsOpen: false, balanceOrigin: null };
}
