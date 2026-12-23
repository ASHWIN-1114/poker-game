// Card-specific motion curves (J.1): the deal toss and the flip. Pure functions of normalised time
// t in 0..1, so they can be tested and shared by any card mover.
import { easeOut } from "./motion";

/** How much of a flip is spent winding up (a small tip the wrong way) before it snaps over. */
export const FLIP_WINDUP = 0.16;
/** How far past flat the snap carries (fraction of a half turn) before settling. */
export const FLIP_OVERSHOOT = 0.09;
/** How much the card squashes along its length on wind-up and on landing. */
export const FLIP_SQUASH = 0.08;

const clamp01 = (t: number) => (t < 0 ? 0 : t > 1 ? 1 : t);

/**
 * How far over a flipping card is: 0 = how it started, 1 = turned over. Tips back a touch on the
 * wind-up, snaps over fast, carries past flat by FLIP_OVERSHOOT, then settles back with one small wobble.
 */
export function flipTurn(t: number) {
  t = clamp01(t);
  if (t <= 0) return 0;
  if (t >= 1) return 1;
  if (t < FLIP_WINDUP) return -0.05 * Math.sin((Math.PI * t) / FLIP_WINDUP);
  const u = (t - FLIP_WINDUP) / (1 - FLIP_WINDUP);
  const snap = 0.42; // share of the rest spent getting over
  if (u < snap) {
    const k = u / snap;
    // Fast out of the wind-up, still moving when it reaches the overshoot peak.
    return (1 + FLIP_OVERSHOOT) * (1 - Math.pow(1 - k, 2.4));
  }
  // Settle: a damped wobble from the peak back to flat.
  const k = (u - snap) / (1 - snap);
  return 1 + FLIP_OVERSHOOT * Math.cos(Math.PI * 1.5 * k) * Math.pow(1 - k, 2);
}

/**
 * Length multiplier while flipping (the width gets the inverse, so the card keeps its area).
 * Squashes on the wind-up, stretches as it snaps over, squashes again as it lands, then 1.
 */
export function flipSquash(t: number) {
  t = clamp01(t);
  if (t < FLIP_WINDUP) return 1 - FLIP_SQUASH * Math.sin((Math.PI * t) / FLIP_WINDUP);
  const u = (t - FLIP_WINDUP) / (1 - FLIP_WINDUP);
  return 1 + FLIP_SQUASH * 0.7 * Math.sin(Math.PI * 2 * u) * Math.pow(1 - u, 1.5);
}

/**
 * Height of a toss as a share of its arc. Rises quickly off the deck, skims down flatter and is
 * on the felt a little before the slide ends (the landing reads as a slap, not a float).
 * `land` is the share of the move at which it touches down; `shape` < 1 peaks early (a skim),
 * > 1 peaks late and drops steeply (a slam).
 */
export function tossHeight(t: number, land = 1 / 1.12, shape = 0.75) {
  t = clamp01(t);
  const k = t / land;
  if (k >= 1) return 0;
  return Math.sin(Math.PI * Math.pow(k, shape));
}

/**
 * Extra yaw (radians) a dealt card still has to unwind: starts at `turns` full turns and runs down
 * to 0, quick at first and slowing as it lands.
 */
export function dealSpin(t: number, turns: number) {
  return (1 - easeOut(clamp01(t))) * turns * Math.PI * 2;
}
