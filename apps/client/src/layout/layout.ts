// Table geometry and where everything sits. The felt is a stadium (two half-circles joined by
// straights) at y = 0. Seats are spaced by equal arc length, so 2–15 players never bunch up at the
// ends. Seat numbers run clockwise seen from above (action moves to the player's left), and the
// whole ring is rotated so that the viewer's own seat is at the bottom, nearest the camera.
import * as THREE from "three";

export const TABLE = {
  /** Half length of the straight sides of the felt. */
  half: 0.78,
  /** Radius of the felt's rounded ends. */
  radius: 0.96,
  /** Rail width (padded leather), outside the felt. */
  rail: 0.2,
  railHeight: 0.075,
};

export const CARD = { w: 0.17, h: 0.238 };
/** Community cards are drawn bigger than hole cards so the board reads from every seat (plan 2.3). */
export const BOARD_SCALE = 1.4;
export const CHIP = { r: 0.031, h: 0.0105 };

const perimeter = (r: number) => 4 * TABLE.half + 2 * Math.PI * r;

/**
 * Point on the stadium of radius `TABLE.radius + offset`, at fraction `t` of the way around,
 * starting at the bottom centre (+z) and going clockwise seen from above (towards −x first).
 * Returns the point and the outward normal.
 */
export function stadium(t: number, offset: number) {
  const r = TABLE.radius + offset;
  const L = TABLE.half;
  const P = perimeter(r);
  let d = (((t % 1) + 1) % 1) * P;
  // Segments, clockwise from bottom centre: bottom-left straight (L), left arc (πr), top straight (2L),
  // right arc (πr), bottom-right straight (L).
  const arc = Math.PI * r;
  const p = new THREE.Vector3();
  const n = new THREE.Vector3();
  if (d < L) {
    p.set(-d, 0, r);
    n.set(0, 0, 1);
  } else if ((d -= L) < arc) {
    const a = d / r; // 0 → π, from bottom to top around the left end
    p.set(-L - Math.sin(a) * r, 0, Math.cos(a) * r);
    n.set(-Math.sin(a), 0, Math.cos(a));
  } else if ((d -= arc) < 2 * L) {
    p.set(-L + d, 0, -r);
    n.set(0, 0, -1);
  } else if ((d -= 2 * L) < arc) {
    const a = d / r;
    p.set(L + Math.sin(a) * r, 0, -Math.cos(a) * r);
    n.set(Math.sin(a), 0, -Math.cos(a));
  } else {
    d -= arc;
    p.set(L - d, 0, r);
    n.set(0, 0, 1);
  }
  return { p, n };
}

export interface SeatSpot {
  seat: number;
  /** Fraction around the table (0 = bottom centre, nearest the camera). */
  t: number;
  /** Outward normal (table centre → player). */
  normal: THREE.Vector3;
  /** Right-hand direction from the player's point of view, along the rail. */
  tangent: THREE.Vector3;
  /** Yaw that turns +z (card bottom, character front) towards the player. */
  yaw: number;
  character: THREE.Vector3;
  cards: THREE.Vector3;
  bet: THREE.Vector3;
  stack: THREE.Vector3;
  button: THREE.Vector3;
  badge: THREE.Vector3;
}

/**
 * Where each seat sits round the rail (0–1, 0 = bottom centre), going round from `anchor`. Seated
 * players (`occupied`) are spread evenly, however many there are, so six players at a nine-seat table
 * fill it instead of bunching on one side; empty seats keep their order and share the gaps between
 * their neighbours. Without `occupied` (or nobody seated) every seat is evenly spaced. The anchor sits
 * at 0 when it's taken; otherwise the seated players straddle the bottom.
 */
export function seatTs(count: number, anchor: number, occupied?: readonly boolean[]): number[] {
  const ring = Array.from({ length: count }, (_, k) => (anchor + k) % count);
  const taken = occupied ? ring.filter((seat) => occupied[seat]) : [];
  const ts = new Array<number>(count).fill(0);
  if (taken.length === 0) {
    ring.forEach((seat, k) => (ts[seat] = k / count));
    return ts;
  }
  const n = taken.length;
  const start = occupied![anchor] ? 0 : 0.5 / n;
  const pos = new Map(taken.map((seat, j) => [seat, start + j / n]));
  // Walk the ring from each taken seat to the next one, placing the empty seats in between.
  const ringIdx = new Map(ring.map((seat, k) => [seat, k]));
  for (let j = 0; j < n; j++) {
    const a = taken[j];
    const b = taken[(j + 1) % n];
    const ta = pos.get(a)!;
    const tb = j + 1 < n ? pos.get(b)! : pos.get(b)! + 1;
    const ia = ringIdx.get(a)!;
    const ib = j + 1 < n ? ringIdx.get(b)! : ringIdx.get(b)! + count;
    ts[a] = ta % 1;
    for (let i = ia + 1; i < ib; i++) ts[ring[i % count]] = (ta + ((tb - ta) * (i - ia)) / (ib - ia)) % 1;
  }
  // Empty seats before the first taken one in ring order were placed by the wrap-around segment.
  return ts;
}

/** How far outside the rail a seat badge's centre sits: `ends` at the top and bottom, plus `sides` at the sides. */
export const BADGE_GAP = { ends: 0.13, sides: 0.07 };

/** Where the bottom (your) seat's bet goes: beside the hero cards, toward its stack side. */
export const HERO_BET = { inward: -0.36, side: 0.62 };

/** Seat spots for a table with `count` seats, rotated so `anchor` is at the bottom (see seatTs). */
export function seatSpots(count: number, anchor: number, occupied?: readonly boolean[]): SeatSpot[] {
  const out: SeatSpot[] = [];
  const ts = seatTs(count, anchor, occupied);
  for (let seat = 0; seat < count; seat++) {
    const t = ts[seat];
    const at = (offset: number, side = 0, y = 0) => {
      const { p, n } = stadium(t, offset);
      // Right hand of a player facing the centre: (n.z, 0, −n.x).
      const tan = new THREE.Vector3(n.z, 0, -n.x);
      return p.addScaledVector(tan, side).setY(y);
    };
    const { n } = stadium(t, 0);
    const tangent = new THREE.Vector3(n.z, 0, -n.x);
    out.push({
      seat,
      t,
      normal: n.clone(),
      tangent,
      yaw: Math.atan2(n.x, n.z),
      character: at(TABLE.rail + 0.24, 0, -0.08),
      cards: at(-0.22, 0, 0),
      // Your own bet sits to the right of your cards: in front of them it hid under the big hero hand.
      bet: seat === anchor ? at(HERO_BET.inward, HERO_BET.side, 0) : at(-0.46, 0, 0),
      stack: at(-0.07, 0.2, 0),
      button: at(-0.3, -0.21, 0),
      // Just outside the rail, on the floor (Y12: no characters any more, so no room kept for one).
      // Side seats sit a little further out: a badge is wider than it is tall.
      badge: at(TABLE.rail + BADGE_GAP.ends + BADGE_GAP.sides * Math.abs(n.x), 0, 0),
    });
  }
  return out;
}

/** Board card positions, left to right as seen from the camera. */
export const boardSpot = (i: number) => new THREE.Vector3((i - 2) * (CARD.w * BOARD_SCALE + 0.03), 0, 0.05);
export const POT_SPOT = new THREE.Vector3(0, 0, -0.27);
/** Where pile `i` of `n` pot piles sits (main pot, then side pots, left to right). */
/** Gap between pot piles: roomy for a few side pots, squeezed to the board's width for many. */
export const potPileGap = (n: number) => (n <= 1 ? 0 : Math.min(0.36, 1.3 / (n - 1)));
/** Chip columns per row in a pot pile, so neighbouring piles never touch. */
export const potPileColumns = (n: number) => (n <= 1 ? 6 : Math.max(1, Math.floor((potPileGap(n) - 0.05) / (CHIP.r * 2.08))));
export const potPileSpot = (i: number, n: number) => POT_SPOT.clone().setX((i - (n - 1) / 2) * potPileGap(n));
/** The "Pot" total label, just beyond the pot pile (further back when side pots split it). */
export const potLabelSpot = (piles: number) => new THREE.Vector3(POT_SPOT.x, 0.02, POT_SPOT.z - (piles > 1 ? 0.17 : 0.12));
/** Half-size (world units on the felt) of the area a bet pill must keep clear around the pot label. */
export const POT_LABEL_CLEAR = { x: 0.32, z: 0.17 };
/**
 * Where a seat's bet pill goes: on the centre side of its chips, unless that lands on the pot label
 * (far seats near the middle of a big table); then on the outer side, between the chips and the cards.
 */
export function betLabelSpot(spot: Pick<SeatSpot, "bet" | "normal">): THREE.Vector3 {
  const inward = spot.bet.clone().addScaledVector(spot.normal, -0.09).setY(0.02);
  // Outer side: far enough out to clear the pot label even when side pots push it back.
  return potLabelClash(inward) ? spot.bet.clone().addScaledVector(spot.normal, 0.12).setY(0.02) : inward;
}
/** True when a pill at `p` would touch the pot label (in either of its positions). */
export function potLabelClash(p: THREE.Vector3): boolean {
  const back = potLabelSpot(2).z - POT_LABEL_CLEAR.z;
  const front = potLabelSpot(1).z + POT_LABEL_CLEAR.z;
  return Math.abs(p.x - POT_SPOT.x) < POT_LABEL_CLEAR.x && p.z > back && p.z < front;
}
export const DECK_SPOT = new THREE.Vector3(0.62, 0.02, -0.42);
export const MUCK_SPOT = new THREE.Vector3(-0.1, 0.0, -0.2);

/** Where the camera starts before the first fit (layout/framing.ts fits it to the screen). */
export const CAMERA_HOME = { position: new THREE.Vector3(0, 5.0, 5.05), target: new THREE.Vector3(0, -0.15, 0.05), fov: 30 };
