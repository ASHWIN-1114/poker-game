// Local interface state (which panels and dialogs are open) and local display options.
import { create } from "zustand";
import type { PreAction } from "../shared/preAction";
import type { Throwable } from "../shared/emotes";

const FOUR_COLOR_KEY = "vr:fourColor";
const REDUCE_KEY = "vr:reduceMotion";
const SHAKE_KEY = "vr:shake";
const storage = typeof localStorage === "undefined" ? null : localStorage;
/** Until you choose, reduced motion follows the system setting. */
const systemReduce = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
const savedReduce = storage?.getItem(REDUCE_KEY);

interface UiState {
  buyInSeat: number | null;
  hostOpen: boolean;
  ledgerOpen: boolean;
  profileOpen: boolean;
  /** Screen y (px) of the result banner's lower edge: just above the board (layout/framing.ts bannerBottom). */
  bannerY: number | null;
  /** P.1: shaders compiled and textures uploaded; the loading veil lifts. */
  sceneReady: boolean;
  /** Pre-action chosen while waiting for your turn. */
  preAction: PreAction | null;
  /** Throwable picked from the tray, waiting for a click on a player's seat. */
  throwing: Throwable | null;
  /** When you last sent an emote / threw something (performance.now()), for the host's limits. */
  emotedAt: number;
  threwAt: number;
  /** 4-colour deck (diamonds blue, clubs green); saved on this device. */
  fourColor: boolean;
  setFourColor(on: boolean): void;
  /** Reduce motion (J.7): no camera pushes or shake, no looping glows, things fade instead of flying. */
  reduceMotion: boolean;
  /** Screen shake on big moments (an all-in landing, a monster hand); off under reduce motion. */
  shake: boolean;
  setComfort(p: { reduceMotion?: boolean; shake?: boolean }): void;
  set(p: Partial<Omit<UiState, "set" | "setFourColor" | "setComfort">>): void;
}

export const useUi = create<UiState>((set) => ({
  buyInSeat: null,
  hostOpen: false,
  ledgerOpen: false,
  profileOpen: false,
  bannerY: null,
  preAction: null,
  throwing: null,
  emotedAt: -Infinity,
  threwAt: -Infinity,
  sceneReady: false,
  fourColor: storage?.getItem(FOUR_COLOR_KEY) === "1",
  setFourColor: (on) => {
    storage?.setItem(FOUR_COLOR_KEY, on ? "1" : "0");
    set({ fourColor: on });
  },
  reduceMotion: savedReduce == null ? systemReduce : savedReduce === "1",
  shake: storage?.getItem(SHAKE_KEY) !== "0",
  setComfort: (p) => {
    if (p.reduceMotion !== undefined) storage?.setItem(REDUCE_KEY, p.reduceMotion ? "1" : "0");
    if (p.shake !== undefined) storage?.setItem(SHAKE_KEY, p.shake ? "1" : "0");
    set(p);
  },
  set: (p) => set(p),
}));
