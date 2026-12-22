// Chip and dealer-puck shapes (scene/table/chipFeel.ts).
import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { CHIP } from "../src/layout/layout";
import { CHIP_VALUES } from "../src/shared/chips";
import { chipGeometry, chipLabel, chipShadowGeometry, PUCK, puckGeometry } from "../src/scene/table/chipFeel";

describe("chip shadow stand-in", () => {
  it("sits inside the chip's box on y = 0 and stays far cheaper than the chip", () => {
    const s = chipShadowGeometry();
    s.computeBoundingBox();
    const b = s.boundingBox!;
    expect(b.min.y).toBeCloseTo(0, 7);
    expect(b.max.y).toBeCloseTo(CHIP.h, 7);
    expect(b.max.x).toBeLessThan(CHIP.r);
    const tris = (g: THREE.BufferGeometry) => g.index!.count / 3;
    expect(tris(s)).toBeLessThanOrEqual(40);
    expect(tris(chipGeometry())).toBeLessThanOrEqual(300);
  });
});

describe("chip geometry", () => {
  const g = chipGeometry();
  const pos = g.attributes.position as THREE.BufferAttribute;
  const nor = g.attributes.normal as THREE.BufferAttribute;
  const part = g.attributes.aPart as THREE.BufferAttribute;
  const uv = g.attributes.uv as THREE.BufferAttribute;

  it("fits its CHIP box and rests on y = 0, so stacks of k × CHIP.h still sit flush", () => {
    g.computeBoundingBox();
    const b = g.boundingBox!;
    expect(b.min.y).toBeCloseTo(0, 7);
    expect(b.max.y).toBeCloseTo(CHIP.h, 7);
    expect(b.max.x).toBeLessThanOrEqual(CHIP.r + 1e-7);
    expect(b.max.x).toBeGreaterThan(CHIP.r * 0.99);
  });

  it("has normals pointing out of the chip", () => {
    const c = new THREE.Vector3(0, CHIP.h / 2, 0);
    const p = new THREE.Vector3();
    const n = new THREE.Vector3();
    for (let i = 0; i < pos.count; i++) {
      p.fromBufferAttribute(pos, i).sub(c);
      n.fromBufferAttribute(nor, i);
      expect(n.length()).toBeCloseTo(1, 3);
      expect(n.dot(p), `vertex ${i}`).toBeGreaterThan(0);
    }
  });

  it("winds every triangle the way its normals face (no inside-out bevel)", () => {
    const idx = g.index!;
    const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), n = new THREE.Vector3();
    for (let t = 0; t < idx.count; t += 3) {
      a.fromBufferAttribute(pos, idx.getX(t));
      b.fromBufferAttribute(pos, idx.getX(t + 1));
      c.fromBufferAttribute(pos, idx.getX(t + 2));
      const face = new THREE.Vector3().subVectors(b, a).cross(new THREE.Vector3().subVectors(c, a));
      if (face.lengthSq() < 1e-16) continue; // degenerate lathe pole triangles
      n.fromBufferAttribute(nor, idx.getX(t));
      expect(face.dot(n), `triangle ${t / 3}`).toBeGreaterThan(0);
    }
  });

  it("marks flat faces (part 1, planar uv, upright from the camera) and the edge (part 0)", () => {
    let faces = 0;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
      if (part.getX(i) === 1) {
        faces++;
        expect(Math.abs(y) < 1e-7 || Math.abs(y - CHIP.h) < 1e-7).toBe(true);
        expect(uv.getX(i)).toBeCloseTo(0.5 + x / (2 * CHIP.r), 6);
        expect(uv.getY(i)).toBeCloseTo(0.5 - z / (2 * CHIP.r), 6); // far side (−z) = top of the label
      } else {
        expect(Math.hypot(x, z)).toBeGreaterThan(CHIP.r * 0.6);
        expect(uv.getY(i)).toBeCloseTo(y / CHIP.h, 6);
      }
    }
    expect(faces).toBeGreaterThan(0);
  });
});

describe("dealer puck", () => {
  it("is thicker and wider than a chip, with 3 material groups (rim, top, bottom)", () => {
    const g = puckGeometry();
    g.computeBoundingBox();
    expect(g.boundingBox!.max.y).toBeCloseTo(PUCK.h, 7);
    expect(PUCK.h).toBeGreaterThan(CHIP.h * 2);
    expect(PUCK.r).toBeGreaterThan(CHIP.r);
    expect(g.groups.length).toBe(3);
  });
});

describe("chip labels", () => {
  it("are short and distinct for every value", () => {
    const labels = CHIP_VALUES.map(chipLabel);
    expect(labels).toEqual(["5K", "1K", "500", "100", "25", "5", "1"]);
    expect(new Set(labels).size).toBe(labels.length);
  });
});
