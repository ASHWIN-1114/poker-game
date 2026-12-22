// Local interface state (which panels and dialogs are open) and local display options.
import { create } from "zustand";

const FOUR_COLOR_KEY = "vr:fourColor";
const storage = typeof localStorage === "undefined" ? null : localStorage;

interface UiState {
  buyInSeat: number | null;
  hostOpen: boolean;
  ledgerOpen: boolean;
  profileOpen: boolean;
  /** Screen y (px) of the result banner's lower edge: just above the board (layout/framing.ts bannerBottom). */
  bannerY: number | null;
  /** Pre-action chosen while waiting for your turn. */
  preAction: "checkFold" | "callAny" | null;
  /** 4-colour deck (diamonds blue, clubs green); saved on this device. */
  fourColor: boolean;
  setFourColor(on: boolean): void;
  set(p: Partial<Omit<UiState, "set" | "setFourColor">>): void;
}

export const useUi = create<UiState>((set) => ({
  buyInSeat: null,
  hostOpen: false,
  ledgerOpen: false,
  profileOpen: false,
  bannerY: null,
  preAction: null,
  fourColor: storage?.getItem(FOUR_COLOR_KEY) === "1",
  setFourColor: (on) => {
    storage?.setItem(FOUR_COLOR_KEY, on ? "1" : "0");
    set({ fourColor: on });
  },
  set: (p) => set(p),
}));
