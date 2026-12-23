// What the table *shows* right now. Only the director writes it (step by step while it plays the
// server's events); the 3D scene and HUD read it and animate toward it. It always ends equal to
// the server view.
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
  /** Turned up after the hand (showAllHands or Show): folded cards come back from the muck face up. */
  shown: boolean;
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
  /**
   * A big moment (J.3, J.4): the camera pushes toward a shover (`seat`) or the board (`seat` null)
   * for `ms`, at `strength` 0..1. An all-in's stack coils up for the first `windupMs`. New id = new push.
   */
  focus: { id: number; seat: number | null; ms: number; windupMs: number; strength: number } | null;
  /** An all-in's chips hit the felt: the "ALL IN" stamp and the light flare. New id = new stamp. */
  stamp: { id: number; seat: number } | null;
  /** The flop sits as one face-down pile on the first board spot (before it fans out). */
  flopPile: boolean;
  /** The river being squeezed: face down, or peeling up off the felt. */
  squeeze: "down" | "peel" | null;
  /**
   * A split pot cracking apart (J.5): the pot's chips break into one pile per winner (`amounts`, in
   * `seats` order) just before they pour out. New id = new crack.
   */
  crack: { id: number; seats: number[]; amounts: number[] } | null;
  /**
   * The betting is over (showdown or award, Y12): the camera looks straight down on the whole table and
   * every hand, yours included, lies face up on the felt. Cleared when the next hand starts.
   */
  overview: boolean;
}

export { MAX_SEATS } from "@poker/protocol";
import { MAX_SEATS } from "@poker/protocol";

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
  shown: false,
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
  overview: false,
  focus: null,
  stamp: null,
  flopPile: false,
  squeeze: null,
  crack: null,
}));
