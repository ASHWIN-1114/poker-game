// Big-moment curves (J.3, J.4): the camera push, the all-in wind-up, the light flare and the river
// squeeze. Pure functions of time, so they can be tested and shared.
import { easeInOut, easeOut } from "./motion";

const clamp01 = (t: number) => (t < 0 ? 0 : t > 1 ? 1 : t);

/** Seconds the camera takes to ease back home after a push ends. */
export const PUSH_RELEASE = 0.7;

/**
 * How far in the camera is pushed (0..1), `age` seconds into a push that lasts `life` seconds:
 * eases in over the first `rise` seconds, holds, then eases back over PUSH_RELEASE after it ends.
 */
export function pushAmount(age: number, life: number, rise = 0.35) {
  if (age < 0) return 0;
  const r = Math.min(rise, life * 0.5);
  if (age < r) return easeOut(age / r);
  if (age < life) return 1;
  return 1 - easeInOut(clamp01((age - life) / PUSH_RELEASE));
}

/**
 * The all-in wind-up, `t` 0..1 over it: the stack coils up (`lift` 0..1) and trembles (`shake`,
 * -1..1 times the lift), then drops back just as the chips are shoved, so it is flat again at 1.
 */
export function windup(t: number) {
  t = clamp01(t);
  const lift = t < 0.75 ? easeOut(t / 0.75) : 1 - easeInOut((t - 0.75) / 0.25);
  return { lift, shake: Math.sin(t * Math.PI * 2 * 7) * lift };
}

/** A flash of light, `age` seconds after the shove lands: snaps up in 50 ms, dies away in about a second. */
export function flare(age: number) {
  if (age < 0 || age > 1.2) return 0;
  if (age < 0.05) return age / 0.05;
  return Math.exp(-(age - 0.05) / 0.22) * (1 - clamp01((age - 0.9) / 0.3));
}

/** How far the squeezed river card peels up off the felt, radians. */
export const PEEL_ANGLE = 0.55;

/**
 * Where a card's centre sits when it is peeled up by `angle` about its near edge (the +z end, which
 * stays on the felt), for a card `halfLen` long from centre to end: the lift and the slide toward the hinge.
 */
export function peelOffset(angle: number, halfLen: number) {
  return { dy: halfLen * Math.sin(angle), dz: halfLen * (1 - Math.cos(angle)) };
}

/** Seconds a screen shake lasts (design rule 7: short, only for big moments). */
export const SHAKE_LIFE = 0.45;

/**
 * Screen shake (J.7) `age` seconds after a hit at `strength` 0..1: a small camera pitch and roll in
 * radians (under a degree) that dies away by SHAKE_LIFE. Writes into `out`, so a frame loop can call
 * it without allocating.
 */
export function shakeAngles(age: number, strength: number, out: { pitch: number; roll: number }) {
  if (age < 0 || age >= SHAKE_LIFE || strength <= 0) {
    out.pitch = out.roll = 0;
    return out;
  }
  const amp = 0.009 * Math.min(1, strength) * Math.pow(1 - age / SHAKE_LIFE, 2);
  out.pitch = amp * Math.sin(age * Math.PI * 2 * 17);
  out.roll = amp * 0.6 * Math.sin(age * Math.PI * 2 * 11 + 1.3);
  return out;
}
