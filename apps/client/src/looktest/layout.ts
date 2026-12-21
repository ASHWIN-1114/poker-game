// Seat and spot positions around an elliptical table (table top at y = 0).
import type { Theme } from "./themes";

export const SEATS = 8;
export const CHIPS_PER_SEAT = 6;
export const CHIP_H = 0.038;
export const CARD_W = 0.42;
export const CARD_H = 0.6;

export interface Spot {
  x: number;
  z: number;
}

export interface Layout {
  angle: number[];
  seat: Spot[];
  hole: Spot[][];
  holeRy: number[];
  stack: Spot[];
  bet: Spot[];
  facing: number[];
  board: Spot[];
  deck: Spot;
  muck: Spot;
  pot: Spot;
  potPile: { x: number; z: number; y: number }[];
}

const onEllipse = (t: Theme, a: number, f: number): Spot => ({
  x: Math.cos(a) * t.rx * f,
  z: Math.sin(a) * t.rz * f,
});

export function makeLayout(t: Theme): Layout {
  const angle = Array.from({ length: SEATS }, (_, i) => Math.PI / 2 + (i * Math.PI * 2) / SEATS);
  const holeRy = angle.map((a) => Math.PI / 2 - a);
  const hole = angle.map((a, i) => {
    const c = onEllipse(t, a, 0.7);
    const ry = holeRy[i];
    const tx = Math.cos(ry);
    const tz = -Math.sin(ry);
    return [
      { x: c.x - tx * 0.13, z: c.z - tz * 0.13 },
      { x: c.x + tx * 0.13, z: c.z + tz * 0.13 },
    ];
  });
  const stack = angle.map((a) => {
    const c = onEllipse(t, a, 0.8);
    const s = onEllipse(t, a + 0.32, 0.8);
    return { x: (c.x + s.x * 2) / 3, z: (c.z + s.z * 2) / 3 };
  });
  const potPile = Array.from({ length: 12 }, (_, i) => {
    const r = i === 0 ? 0 : 0.11 + 0.045 * Math.sqrt(i);
    const a = i * 2.4;
    return { x: Math.cos(a) * r, z: 0.7 + Math.sin(a) * r * 0.8, y: (i % 3) * CHIP_H };
  });
  return {
    angle,
    seat: angle.map((a) => onEllipse(t, a, 1.32)),
    hole,
    holeRy,
    stack,
    bet: angle.map((a) => onEllipse(t, a, 0.52)),
    facing: angle.map((a) => Math.atan2(-Math.cos(a), -Math.sin(a))),
    board: [-1.2, -0.6, 0, 0.6, 1.2].map((x) => ({ x, z: -0.1 })),
    deck: { x: -0.75, z: -0.95 },
    muck: { x: 0.75, z: -0.95 },
    pot: { x: 0, z: 0.7 },
    potPile,
  };
}
