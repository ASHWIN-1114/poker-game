// HUD feel maths (J.6): the timer heartbeat and how long a number takes to count. Pure, no React,
// so the seat timer (scene) and the tick sound (hud) share one clock and it can be tested.

/** The heartbeat starts when this much of the turn is left. */
export const LOW_MS = 5000;
/** In the last FAST_MS the heart beats twice as fast. */
const FAST_MS = 2000;

/**
 * Which heartbeat we are in with `leftMs` of the turn left: -1 before the last 5 s (and at 0),
 * then 0, 1, 2 once a second, then 3..6 twice a second over the last 2 s. A new index = a new beat
 * (one tick sound, one pulse of the ring).
 */
export function beatIndex(leftMs: number) {
  if (leftMs >= LOW_MS || leftMs <= 0) return -1;
  if (leftMs > FAST_MS) return Math.floor((LOW_MS - leftMs) / 1000);
  return 3 + Math.floor((FAST_MS - leftMs) / 500);
}

/** How far into the current beat (0..1); 0 outside the heartbeat. */
export function beatPhase(leftMs: number) {
  if (beatIndex(leftMs) < 0) return 0;
  return leftMs > FAST_MS ? ((LOW_MS - leftMs) % 1000) / 1000 : ((FAST_MS - leftMs) % 500) / 500;
}

/** The ring's size through one beat: a lub at the start, a softer dub just after, then rest (1). */
export function beatScale(phase: number) {
  const lub = 0.14 * Math.exp(-phase * 14);
  const dub = phase >= 0.22 ? 0.07 * Math.exp(-(phase - 0.22) * 14) : 0;
  return 1 + lub + dub;
}

/**
 * How long a number takes to count from one value to another: bigger jumps count longer, so a
 * huge pot feels huge (design "Rules of juice" 8). `base` ms is a change of about 30 chips;
 * the result stays within 0.6 .. 2 times it.
 */
export function countMs(delta: number, base: number) {
  const k = 0.6 + 0.25 * Math.log10(1 + Math.abs(delta));
  return base * Math.min(2, Math.max(0.6, k));
}

/** A number that grew by at least half (or from nothing to a lot) gets the bigger pop. */
export function bigGrowth(from: number, to: number) {
  return to > from && to - from >= Math.max(1, Math.abs(from)) * 0.5;
}
