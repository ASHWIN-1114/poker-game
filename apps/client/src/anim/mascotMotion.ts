// Secondary motion for the mascots (art direction v4 §6.5): damped springs that make the keyed
// clips feel alive. A body squash that keeps its volume and is kicked by every contact (a knock,
// a chip push, a hop landing), a head that lags behind the body, and a hat that wobbles after the
// head. Pure and allocation-free per frame: the scene reads the numbers and poses the bones.

/** One damped spring: position x toward a target, velocity v. */
export interface Spring {
  x: number;
  v: number;
}

export const spring = (x = 0): Spring => ({ x, v: 0 });

/**
 * Advance a spring by dt toward `target` (semi-implicit Euler, stable for game frame times).
 * `freq` is the natural frequency in Hz, `zeta` the damping ratio (< 1 overshoots and wobbles).
 * Long frames are split so a hitch never explodes the spring.
 */
export function stepSpring(s: Spring, target: number, dt: number, freq: number, zeta: number): void {
  const w = 2 * Math.PI * freq;
  let left = Math.min(dt, 0.25);
  while (left > 0) {
    const h = Math.min(left, 1 / 120);
    const a = -2 * zeta * w * s.v - w * w * (s.x - target);
    s.v += a * h;
    s.x += s.v * h;
    left -= h;
  }
}

/** Volume-keeping squash: stretch y by s, shrink x and z by 1/sqrt(s). */
export function squashScale(s: number): { xz: number; y: number } {
  const y = Math.max(0.6, Math.min(1.5, s));
  return { xz: 1 / Math.sqrt(y), y };
}

/** Contact moments per clip (seconds into the clip) that kick the squash. Matches mascot.py. */
export const CONTACTS: Record<string, readonly number[]> = {
  check: [9 / 30, 17 / 30],
  bet: [16 / 30],
  raise: [17 / 30],
  all_in: [18 / 30, 26 / 30],
  fold: [15 / 30],
  win: [8 / 30, 23 / 30, 39 / 30],
  lose: [22 / 30],
};

/** Contacts passed when a clip's time moves from `from` to `to` (same clip, no wrap). */
export function contactsCrossed(clip: string, from: number, to: number): number {
  const list = CONTACTS[clip];
  if (!list || to <= from) return 0;
  let n = 0;
  for (const t of list) if (t > from && t <= to) n++;
  return n;
}

export interface MascotSprings {
  squash: Spring; // 0 = rest; added to a scale of 1
  headX: Spring; // follow-through of the head (radians, about the side axis)
  headZ: Spring; // ... about the forward axis
  hatX: Spring;
  hatZ: Spring;
  look: Spring; // yaw toward whoever acts (radians)
}

export const mascotSprings = (): MascotSprings => ({
  squash: spring(),
  headX: spring(),
  headZ: spring(),
  hatX: spring(),
  hatZ: spring(),
  look: spring(),
});

/** Kick the body: a negative amount squashes, positive stretches; the springs do the rest. */
export function kick(m: MascotSprings, amount: number): void {
  m.squash.v += amount;
}

/**
 * One frame of secondary motion. `bodyVelX/Z` is how fast the upper body is swinging (its up
 * vector's change per second, in the mascot's own side and forward axes); the head lags against
 * it and the hat lags behind the head. `lookTarget` is the yaw the head wants (clamped).
 */
export function updateSprings(m: MascotSprings, dt: number, bodyVelX: number, bodyVelZ: number, lookTarget: number): void {
  stepSpring(m.squash, 0, dt, 2.6, 0.32);
  const clampV = (v: number) => Math.max(-6, Math.min(6, v));
  const vx = clampV(bodyVelX);
  const vz = clampV(bodyVelZ);
  stepSpring(m.headX, -vz * 0.05, dt, 3.2, 0.35);
  stepSpring(m.headZ, vx * 0.05, dt, 3.2, 0.35);
  // the hat follows the head's own wobble plus the body swing, a little looser
  stepSpring(m.hatX, -vz * 0.07 - m.headX.v * 0.02, dt, 4.2, 0.22);
  stepSpring(m.hatZ, vx * 0.07 - m.headZ.v * 0.02, dt, 4.2, 0.22);
  const lim = 0.6;
  stepSpring(m.look, Math.max(-lim, Math.min(lim, lookTarget)), dt, 1.4, 0.8);
}

/** Smooth 0..1 blend weight for clip cross-fades (eased both ends, never a pop). */
export function blendWeight(t: number, duration: number): number {
  if (duration <= 0) return 1;
  const x = Math.max(0, Math.min(1, t / duration));
  return x * x * (3 - 2 * x);
}
