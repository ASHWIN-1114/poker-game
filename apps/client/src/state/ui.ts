// Local interface state (which panels and dialogs are open).
import { create } from "zustand";

interface UiState {
  buyInSeat: number | null;
  hostOpen: boolean;
  ledgerOpen: boolean;
  profileOpen: boolean;
  /** Pre-action chosen while waiting for your turn. */
  preAction: "checkFold" | "callAny" | null;
  set(p: Partial<Omit<UiState, "set">>): void;
}

export const useUi = create<UiState>((set) => ({
  buyInSeat: null,
  hostOpen: false,
  ledgerOpen: false,
  profileOpen: false,
  preAction: null,
  set: (p) => set(p),
}));
