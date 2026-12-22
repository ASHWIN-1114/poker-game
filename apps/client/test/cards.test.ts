// Card shape and hero-hand feel (scene/table/cardFeel.ts).
import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { CARD } from "../src/layout/layout";
import { heroLayout, SAFE } from "../src/layout/framing";
import { CARD_HALF_T, CARD_INSET, cardGeometry, cardOutline, HERO_TILT, heroHover, heroLift, heroTilt } from "../src/scene/table/cardFeel";

describe("card geometry", () => {
  const g = cardGeometry();
  const pos = g.attributes.position as THREE.BufferAttribute;
  const side = g.attributes.aSide as THREE.BufferAttribute;
  const uv = g.attributes.uv as THREE.BufferAttribute;

  it("stays inside the painted card in the atlas, so no transparent pixel is drawn", () => {
    for (let i = 0; i < pos.count; i++) {
      expect(Math.abs(pos.getX(i))).toBeLessThanOrEqual(CARD.w / 2 - CARD_INSET + 1e-6);
      expect(Math.abs(pos.getY(i))).toBeLessThanOrEqual(CARD.h / 2 - CARD_INSET + 1e-6);
      expect(uv.getX(i)).toBeGreaterThan(0);
      expect(uv.getX(i)).toBeLessThan(1);
    }
  });

  it("is a thin slab: faces at ±half thickness, thinner than the hole-card stack step", () => {
    expect(CARD_HALF_T * 2).toBeLessThan(0.0018);
    for (let i = 0; i < pos.count; i++) {
      const s = side.getX(i);
      if (s === 1) expect(pos.getZ(i)).toBeCloseTo(CARD_HALF_T, 7);
      if (s === 0) expect(pos.getZ(i)).toBeCloseTo(-CARD_HALF_T, 7);
      if (s === 2) expect(Math.abs(pos.getZ(i))).toBeCloseTo(CARD_HALF_T, 7);
    }
  });

  it("every triangle faces the way its normals point (front +z, back −z, edge outwards)", () => {
    const idx = g.index!;
    const nor = g.attributes.normal as THREE.BufferAttribute;
    const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), n = new THREE.Vector3();
    const counts = [0, 0, 0];
    for (let t = 0; t < idx.count; t += 3) {
      const [i, j, k] = [idx.getX(t), idx.getX(t + 1), idx.getX(t + 2)];
      a.fromBufferAttribute(pos, i);
      b.fromBufferAttribute(pos, j);
      c.fromBufferAttribute(pos, k);
      const face = b.sub(a).cross(c.sub(a));
      n.fromBufferAttribute(nor, i).add(new THREE.Vector3().fromBufferAttribute(nor, j)).add(new THREE.Vector3().fromBufferAttribute(nor, k));
      expect(face.dot(n)).toBeGreaterThan(0);
      counts[side.getX(i)]++;
    }
    expect(counts.every((x) => x > 0)).toBe(true);
  });

  it("the back's art is the front's turned round, so it reads the right way from behind", () => {
    // A back vertex at x has the uv the front has at −x (like a plane rotated by PI about y).
    for (let i = 0; i < pos.count; i++)
      if (side.getX(i) === 0) expect(uv.getX(i)).toBeCloseTo(-pos.getX(i) / CARD.w + 0.5, 6);
  });

  it("the outline is closed, convex and counter-clockwise", () => {
    const o = cardOutline();
    for (let i = 0; i < o.length; i++) {
      const p = o[i], q = o[(i + 1) % o.length], r = o[(i + 2) % o.length];
      const cross = (q.x - p.x) * (r.y - q.y) - (q.y - p.y) * (r.x - q.x);
      expect(cross).toBeGreaterThanOrEqual(-1e-12);
    }
  });
});

describe("hero hover", () => {
  const SIZES = [[1280, 720], [1920, 1080], [1920, 1200]] as const;
  for (const [w, h] of SIZES) {
    const L = heroLayout(w, h);
    const cards = [{ x: L.cx - L.spread, y: L.cy }, { x: L.cx + L.spread, y: L.cy }];
    it(`${w}×${h}: picks the top card where they overlap, nothing outside`, () => {
      expect(heroHover(L.cx, L.cy, L, cards)?.index).toBe(1);
      expect(heroHover(L.cx - L.spread - L.cardW / 2 + 2, L.cy, L, cards)?.index).toBe(0);
      expect(heroHover(L.cx, L.cy - L.cardH, L, cards)).toBeNull();
      expect(heroHover(L.cx + L.spread + L.cardW, L.cy, L, cards)).toBeNull();
      // The slack keeps a lifted card hovered just above its resting top.
      const above = L.cy - L.cardH / 2 - L.lift / 2;
      expect(heroHover(L.cx + L.spread, above, L, cards)).toBeNull();
      expect(heroHover(L.cx + L.spread, above, L, cards, L.lift)?.index).toBe(1);
    });
    it(`${w}×${h}: a hovered card never lifts past the layout's lift (stays on screen)`, () => {
      const s = heroLift(L, true);
      expect(s.pair + s.card).toBeLessThanOrEqual(L.lift + 1e-9);
      expect(L.cy - L.cardH / 2 - s.pair - s.card).toBeGreaterThan(SAFE.top);
      expect(heroLift(L, false)).toEqual({ pair: 0, card: 0 });
    });
  }

  it("tilt turns the side under the pointer away, and is capped", () => {
    expect(heroTilt(0, 0)).toEqual({ x: 0, y: 0 });
    expect(heroTilt(1, 0).y).toBeCloseTo(HERO_TILT.y);
    expect(heroTilt(-3, 5)).toEqual({ x: HERO_TILT.x, y: -HERO_TILT.y });
    // +y about the y axis sends the card's right edge (+x) away from the camera (−z).
    const right = new THREE.Vector3(1, 0, 0).applyEuler(new THREE.Euler(0, heroTilt(1, 0).y, 0));
    expect(right.z).toBeLessThan(0);
    // +x about the x axis sends the bottom edge (−y, the pointer at ny > 0) away too.
    const bottom = new THREE.Vector3(0, -1, 0).applyEuler(new THREE.Euler(heroTilt(0, 1).x, 0, 0));
    expect(bottom.z).toBeLessThan(0);
  });
});
