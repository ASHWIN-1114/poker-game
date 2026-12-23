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
} as const satisfies Record<string, ActionMotion>;

/** Gap between the two knuckle raps of the check sound (measured from the sprite: ~150 ms). */
export const KNOCK_GAP = 0.15;

/** Milliseconds from the start of a motion to its touchdown. */
export const landMs = (m: ActionMotion) => Math.round(m.dur * m.land * 1000);
