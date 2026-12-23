// How long each table action's motion takes, and when it touches down (J.2). Shared by the scene,
// which moves chips and cards with these, and the director, which waits for the touchdown before it
// plays the sound, so the clack is heard the moment the chips hit the felt. Pure numbers.

export interface ActionMotion {
  /** Seconds from start to rest. */
  dur: number;
  /** Share of `dur` at which the toss touches down (the rest is the slide and settle). */
  land: number;
  /** Peak height of the toss, metres. */
  arc: number;
}

export const ACTION_MOTION = {
  /** A blind slid out: quick and low (lands inside T.post). */
  post: { dur: 0.28, land: 0.5, arc: 0.05 },
  /** A bet or call: chips tossed with a tumble, then wobble flat. */
  toss: { dur: 0.42, land: 0.55, arc: 0.1 },
  /** A raise or all-in: chips go up high together and come down hard. */
  slam: { dur: 0.46, land: 0.5, arc: 0.24 },
  /** Bets swept into the pot, and chips back to a stack. */
  sweep: { dur: 0.42, land: 0.55, arc: 0.12 },
  /** Folded cards flicked low to the muck; touches down with the second hit of the fold sound (~140 ms). */
  fold: { dur: 0.5, land: 0.3, arc: 0.05 },
  /** The pot pouring to a winner (J.5): one chip of the cascade. */
  cascade: { dur: 0.56, land: 0.6, arc: 0.16 },
} as const satisfies Record<string, ActionMotion>;

/** The pot cascade (J.5): chips per winner (min..max) and seconds between two chips leaving. */
export const CASCADE = { min: 4, max: 14, stagger: 0.045 } as const;

/** More chips pour for a bigger share: one more per doubling of the big blind, 4..14. */
export function cascadeCount(amount: number, bigBlind: number): number {
  if (amount <= 0) return 0;
  const bbs = amount / Math.max(1, bigBlind);
  return Math.max(CASCADE.min, Math.min(CASCADE.max, Math.round(CASCADE.min + Math.log2(Math.max(1, bbs)))));
}

/** Milliseconds from the start of a cascade of `n` chips to its last touchdown. */
export const cascadeLastMs = (n: number) => Math.round(Math.max(0, n - 1) * CASCADE.stagger * 1000) + landMs(ACTION_MOTION.cascade);

/** Gap between the two knuckle raps of the check sound (measured from the sprite: ~150 ms). */
export const KNOCK_GAP = 0.15;

/** Milliseconds from the start of a motion to its touchdown. */
export const landMs = (m: ActionMotion) => Math.round(m.dur * m.land * 1000);
