// Showdown motion (J.5), pure so it is unit-tested (test/showdownMotion.test.ts): how a split pot
// cracks apart, and how a winner's pile drains as its chips pour out. The cascade's chip count and
// timing live in shared/actionTiming.ts (the director waits for its touchdown too).

/**
 * A split pot cracks (J.5): the piles jump apart from the centre, overshoot and settle. `t` 0..1 over
 * T.splitCrack. Returns how far apart they are (0 = one pile, 1 = at their own spots) and a small hop (0..1).
 */
export function crackSpread(t: number): { spread: number; hop: number } {
  const x = Math.max(0, Math.min(1, t));
  // A fast break (first 35%), then one damped overshoot that settles back to 1.
  const out = 1 - Math.pow(1 - Math.min(1, x / 0.35), 3);
  const settle = x <= 0.35 ? 0 : (x - 0.35) / 0.65;
  const spread = out + 0.14 * Math.sin(settle * Math.PI) * (1 - settle);
  const hop = x < 0.3 ? Math.sin((x / 0.3) * Math.PI) : 0;
  return { spread, hop };
}

/**
 * How much of a winner's pile is still in the pot `t` seconds after its cascade of `n` chips starts,
 * leaving one every `stagger` seconds: it drains in `steps` steps (so the pile is re-laid a few times,
 * not every frame). 1 → 0.
 */
export function drainLeft(t: number, n: number, stagger: number, steps = 5): number {
  const leave = Math.max(1, n) * stagger;
  const f = Math.max(0, Math.min(1, t / leave));
  return 1 - Math.ceil(f * steps - 1e-9) / steps;
}
