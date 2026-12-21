// What the table *shows* right now. The director changes this step by step while it plays the
// server's events, and the 3D scene animates toward it. It always ends equal to the server view.
import { create } from "zustand";

export type Mood = "idle" | "think" | "bet" | "fold" | "allin" | "win" | "lose";

export interface StageSeat {
  seat: number;
  memberId: string | null;
  stack: number;
  bet: number;
  inHand: boolean;
  folded: boolean;
  /** Hole cards dealt so far (0–2), so the deal can be staggered. */
  dealt: number;
  hole: string[] | null;
  allIn: boolean;
  action: { label: string; kind: string; at: number } | null;
  won: number;
  handName: string | null;
  mood: Mood;
  moodAt: number;
}

export interface Banner {
  id: number;
  title: string;
  sub: string;
  tier: number;
}

export interface Stage {
  handNo: number;
  button: number | null;
  board: string[];
  pot: number;
  seats: StageSeat[];
  /** Cards of the winning hand, raised and glowing at showdown. */
  highlight: string[];
  banner: Banner | null;
  /** Bumps when chips move into the pot, for the pot "thump". */
  potKick: number;
  /** Seat that chips stream to (award), with a bump id. */
  award: { seats: number[]; id: number } | null;
}

export const MAX_SEATS = 15;

export const emptySeat = (seat: number): StageSeat => ({
  seat,
  memberId: null,
  stack: 0,
  bet: 0,
  inHand: false,
  folded: false,
  dealt: 0,
  hole: null,
  allIn: false,
  action: null,
  won: 0,
  handName: null,
  mood: "idle",
  moodAt: 0,
});

export const useStage = create<Stage>(() => ({
  handNo: 0,
  button: null,
  board: [],
  pot: 0,
  seats: Array.from({ length: MAX_SEATS }, (_, i) => emptySeat(i)),
  highlight: [],
  banner: null,
  potKick: 0,
  award: null,
}));

export function patchSeat(seat: number, patch: Partial<StageSeat> | ((s: StageSeat) => Partial<StageSeat>)) {
  useStage.setState((st) => {
    const seats = st.seats.slice();
    const cur = seats[seat];
    seats[seat] = { ...cur, ...(typeof patch === "function" ? patch(cur) : patch) };
    return { seats };
  });
}
