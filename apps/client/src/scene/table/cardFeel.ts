// Card shape and hero-hand feel, kept pure so it can be tested (test/cards.test.ts).
// The card is a real rounded slab: a front face, a back face and a thin ivory edge band between them,
// cut to the painted card in the atlas (cardAtlas.ts paints it 6 px in from the cell, radius 22 px,
// so the mesh sits half a pixel inside that and no transparent atlas pixel is ever drawn).
import * as THREE from "three";
import { CARD } from "../../layout/layout";
import type { heroLayout } from "../../layout/framing";

const CELL_W = 240; // cardAtlas.ts CW
export const CARD_INSET = (6.5 / CELL_W) * CARD.w;
export const CARD_RADIUS = (21.5 / CELL_W) * CARD.w;
/** Half the card's thickness. Hole cards stack 0.0018 apart, so the slab must stay thinner than that. */
export const CARD_HALF_T = 0.0008;
const CORNER_SEGS = 6;

/** The card's outline (counter-clockwise from the right edge) with each point's outward normal. */
export function cardOutline() {
  const hw = CARD.w / 2 - CARD_INSET;
  const hh = CARD.h / 2 - CARD_INSET;
  const r = CARD_RADIUS;
  const pts: { x: number; y: number; nx: number; ny: number }[] = [];
  const corners: [number, number, number][] = [
    [hw - r, hh - r, 0],
    [-hw + r, hh - r, Math.PI / 2],
    [-hw + r, -hh + r, Math.PI],
    [hw - r, -hh + r, (3 * Math.PI) / 2],
  ];
  for (const [cx, cy, a0] of corners)
    for (let i = 0; i <= CORNER_SEGS; i++) {
      const a = a0 + (i / CORNER_SEGS) * (Math.PI / 2);
      const nx = Math.cos(a);
      const ny = Math.sin(a);
      pts.push({ x: cx + nx * r, y: cy + ny * r, nx, ny });
    }
  return pts;
}

/**
 * One card: `aSide` is 1 on the face, 0 on the back, 2 on the edge band. UVs run 0–1 over the whole
 * atlas cell, like a plane of CARD size, so the atlas mapping in the shader is unchanged.
 */
export function cardGeometry() {
  const out = cardOutline();
  const n = out.length;
  const pos: number[] = [];
  const nor: number[] = [];
  const uv: number[] = [];
  const side: number[] = [];
  const idx: number[] = [];
  const u = (x: number) => x / CARD.w + 0.5;
  const v = (y: number) => y / CARD.h + 0.5;
  const T = CARD_HALF_T;
  // Faces: a fan from the centre (the outline is convex).
  for (const [z, s, flip] of [[T, 1, false], [-T, 0, true]] as const) {
    const base = pos.length / 3;
    // The back is the front turned round the y axis (x mirrored), so its art reads the right way
    // when seen from behind, just like a plane rotated by PI.
    const mx = flip ? -1 : 1;
    pos.push(0, 0, z);
    nor.push(0, 0, flip ? -1 : 1);
    uv.push(0.5, 0.5);
    side.push(s);
    for (const p of out) {
      pos.push(p.x * mx, p.y, z);
      nor.push(0, 0, flip ? -1 : 1);
      uv.push(u(p.x), v(p.y));
      side.push(s);
    }
    for (let i = 0; i < n; i++) idx.push(base, base + 1 + i, base + 1 + ((i + 1) % n));
  }
  // Edge band: two rings joined by quads, normals pointing out.
  const base = pos.length / 3;
  for (const p of out) {
    for (const z of [T, -T]) {
      pos.push(p.x, p.y, z);
      nor.push(p.nx, p.ny, 0);
      uv.push(u(p.x), v(p.y));
      side.push(2);
    }
  }
  for (let i = 0; i < n; i++) {
    const a = base + i * 2;
    const b = base + ((i + 1) % n) * 2;
    idx.push(a, a + 1, b, b, a + 1, b + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute("aSide", new THREE.Float32BufferAttribute(side, 1));
  g.setIndex(idx);
  return g;
}

type HeroLayout = ReturnType<typeof heroLayout>;

/** Most a hovered hero card turns towards the pointer, in radians (about x, about y). */
export const HERO_TILT = { x: 0.22, y: 0.3 };

/**
 * Which hero card the pointer is over, and where on it (-1…1 across, -1…1 down). Card 1 is drawn on
 * top, so it wins where the two overlap. `cards` are the cards' resting pixel centres; `slack` px
 * more above each card keep it hovered once the lift has carried it up. Roll is small (a few
 * degrees), so an upright box is close enough. nx, ny are clamped to -1…1.
 */
export function heroHover(px: number, py: number, L: HeroLayout, cards: { x: number; y: number }[], slack = 0) {
  const c = (x: number) => Math.max(-1, Math.min(1, x));
  for (let i = cards.length - 1; i >= 0; i--) {
    const dx = (px - cards[i].x) / (L.cardW / 2);
    const top = cards[i].y - L.cardH / 2 - slack;
    const bottom = cards[i].y + L.cardH / 2;
    if (Math.abs(dx) <= 1 && py >= top && py <= bottom) return { index: i, nx: c(dx), ny: c((py - cards[i].y) / (L.cardH / 2)) };
  }
  return null;
}

/** The tilt for a pointer at (nx, ny) on a card: the side under the pointer dips away from you. */
export function heroTilt(nx: number, ny: number) {
  const c = (x: number) => Math.max(-1, Math.min(1, x));
  return { x: c(ny) * HERO_TILT.x, y: c(nx) * HERO_TILT.y };
}

/** How the hover lift is shared: the whole pair rises a little, the card under the pointer the rest. */
export function heroLift(L: HeroLayout, hovered: boolean) {
  return hovered ? { pair: L.lift * 0.45, card: L.lift * 0.55 } : { pair: 0, card: 0 };
}

/** Seconds a gloss sweep takes to cross a card. */
export const SWEEP_TIME = 0.75;
