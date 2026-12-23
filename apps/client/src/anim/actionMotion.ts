// Action motion curves (J.2): the chip tumble and settle, and the felt ripple under a check knock or
// a raise slam. Pure functions of normalised time, so they can be tested and shared.
import { easeOut } from "./motion";

const clamp01 = (t: number) => (t < 0 ? 0 : t > 1 ? 1 : t);

/**
 * Tilt (radians, about the chip's own x axis) of a tossed chip: `turns` full turns in the air,
 * done exactly as it touches down at `land`, then a wobble of up to `wobble` radians that dies away
 * by the end, so it settles flat.
 */
export function tumbleAngle(t: number, land: number, turns: number, wobble: number) {
  t = clamp01(t);
  if (t < land) return turns * Math.PI * 2 * easeOut(t / land);
  const u = (t - land) / (1 - land);
  return wobble * Math.sin(Math.PI * 2 * 2.5 * u) * Math.pow(1 - u, 2);
}

/**
 * A ring of light spreading over the felt, `age` 0..1 over its life: its radius (share of its full
 * size) races out then slows, its strength flashes in and fades. Zero strength outside its life.
 */
export function rippleRing(age: number) {
  if (age < 0 || age > 1) return { radius: 0, alpha: 0 };
  const radius = 0.12 + 0.88 * easeOut(age);
  const alpha = Math.min(1, age / 0.06) * Math.pow(1 - age, 2);
  return { radius, alpha };
}
