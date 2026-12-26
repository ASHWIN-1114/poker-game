// Pure maths for the backdrop (S3): the light cone's shape, where dust motes start, and where blob
// shadows go under chip piles. No three.js scene objects here, so it is unit-tested.
import * as THREE from "three";
import { POT_SPOT, type SeatSpot } from "../../layout/layout";

/** The cone of light from the key spot down to the felt (world units, felt at y = 0). */
export const CONE = { top: 2.6, bottom: 0.02, rTop: 0.22, rBottom: 1.95 };
/** Dust motes drift between these heights, always inside the cone. */
export const MOTES = { count: 140, low: 0.35, high: 2.2, fill: 0.8 };
/** At most this many blob shadows: a stack and a bet per seat (up to 15) plus the pot. */
export const BLOB_CAP = 32;

/** Radius of the light cone at height `y`. */
export function coneRadiusAt(y: number) {
  const k = THREE.MathUtils.clamp((CONE.top - y) / (CONE.top - CONE.bottom), 0, 1);
  return CONE.rTop + (CONE.rBottom - CONE.rTop) * k;
}

/** Small deterministic PRNG (mulberry32), so motes are the same every load. */
function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Per mote: angle, radial fraction (0–1 of the cone radius × MOTES.fill), start height, phase.
 * The shader turns these into a position each frame, so nothing is computed on the CPU.
 */
export function seedMotes(count = MOTES.count, seed = 7) {
  const r = rng(seed);
  const out = new Float32Array(count * 4);
  for (let i = 0; i < count; i++) {
    out[i * 4] = r() * Math.PI * 2;
    out[i * 4 + 1] = Math.sqrt(r()) * MOTES.fill;
    out[i * 4 + 2] = MOTES.low + r() * (MOTES.high - MOTES.low);
    out[i * 4 + 3] = r() * 100;
  }
  return out;
}

/** Where a mote is at time `t` (the same formula as the vertex shader, for tests). */
export function motePosition(m: Float32Array, i: number, t: number, out = new THREE.Vector3()) {
  const [angle, frac, y0, phase] = [m[i * 4], m[i * 4 + 1], m[i * 4 + 2], m[i * 4 + 3]];
  const span = MOTES.high - MOTES.low;
  const y = MOTES.low + ((((y0 - MOTES.low - t * 0.035) % span) + span) % span);
  const a = angle + Math.sin(t * 0.13 + phase) * 0.35;
  const rad = coneRadiusAt(y) * frac;
  return out.set(Math.cos(a) * rad, y, Math.sin(a) * rad);
}

export interface Blob {
  pos: THREE.Vector3;
  yaw: number;
  /** Size along the seat's tangent, then along its normal. */
  sx: number;
  sz: number;
}

interface BlobSeat {
  seat: number;
  memberId: string | null;
  stack: number;
  bet: number;
}

/** Blob shadows for every pile on the felt: seated stacks, bets and the pot. */
export function blobSpots(seats: readonly BlobSeat[], pot: number, spots: readonly SeatSpot[]): Blob[] {
  const out: Blob[] = [];
  for (const s of seats) {
    const spot = spots[s.seat];
    if (!spot || !s.memberId) continue;
    if (s.stack > 0) out.push({ pos: spot.stack, yaw: spot.yaw, sx: 0.27, sz: 0.27 });
    if (s.bet > 0) out.push({ pos: spot.bet, yaw: spot.yaw, sx: 0.26, sz: 0.15 });
  }
  if (pot > 0) out.push({ pos: POT_SPOT, yaw: 0, sx: 0.46, sz: 0.22 });
  return out.slice(0, BLOB_CAP);
}
