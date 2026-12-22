// S2: the table is built from code on the layout's stadium, in at most 4 draws.
import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { TABLE } from "../src/layout/layout";
import { brassProfile, railProfile, RAIL_TOP, sweepRing, tableGeometries } from "../src/scene/table/tableGeometry";

/** Distance of (x, z) from the felt edge (0 on the edge, > 0 outside). */
const edge = (x: number, z: number) => Math.hypot(Math.max(Math.abs(x) - TABLE.half, 0), z) - TABLE.radius;

describe("table geometry", () => {
  it("is at most 4 meshes, each with normals and uvs", () => {
    const parts = Object.values(tableGeometries());
    expect(parts.length).toBeLessThanOrEqual(4);
    for (const g of parts) {
      expect(g.attributes.normal).toBeDefined();
      expect(g.attributes.uv).toBeDefined();
    }
  });

  it("sweeps the rail exactly over the rail width, on the layout's stadium", () => {
    const pos = sweepRing(railProfile()).attributes.position as THREE.BufferAttribute;
    let lo = Infinity;
    let hi = -Infinity;
    let top = 0;
    for (let i = 0; i < pos.count; i++) {
      const d = edge(pos.getX(i), pos.getZ(i));
      lo = Math.min(lo, d);
      hi = Math.max(hi, d);
      top = Math.max(top, pos.getY(i));
    }
    expect(lo).toBeGreaterThanOrEqual(-1e-4);
    expect(hi).toBeCloseTo(TABLE.rail, 3);
    expect(top).toBeCloseTo(RAIL_TOP, 3);
  });

  it("closes the ring (first and last rows meet) with outward-facing normals", () => {
    const profile = railProfile();
    const g = sweepRing(profile, 64);
    const pos = g.attributes.position as THREE.BufferAttribute;
    const nor = g.attributes.normal as THREE.BufferAttribute;
    const n = profile.length;
    const last = pos.count - n;
    for (let i = 0; i < n; i++) {
      expect(pos.getX(last + i)).toBeCloseTo(pos.getX(i), 5);
      expect(pos.getZ(last + i)).toBeCloseTo(pos.getZ(i), 5);
    }
    // The top of the profile faces up.
    const mid = Math.floor(n / 2);
    expect(nor.getY(mid)).toBeGreaterThan(0.9);
  });

  it("winds every face so it points the same way as its normals (front faces visible)", () => {
    for (const g of Object.values(tableGeometries())) {
      const pos = g.attributes.position as THREE.BufferAttribute;
      const nor = g.attributes.normal as THREE.BufferAttribute;
      const idx = g.index!;
      const [a, b, c, n] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
      let wrong = 0;
      let faces = 0;
      for (let f = 0; f < idx.count; f += 3) {
        const [i, j, k] = [idx.getX(f), idx.getX(f + 1), idx.getX(f + 2)];
        a.fromBufferAttribute(pos, i);
        b.fromBufferAttribute(pos, j);
        c.fromBufferAttribute(pos, k);
        const face = b.sub(a).cross(c.sub(a));
        if (face.lengthSq() < 1e-14) continue;
        n.fromBufferAttribute(nor, i).add(c.fromBufferAttribute(nor, j)).add(c.fromBufferAttribute(nor, k));
        faces++;
        if (face.dot(n) < 0) wrong++;
      }
      expect(wrong, `${wrong} of ${faces} faces`).toBe(0);
    }
  });

  it("brass edge covers the joint between felt and rail", () => {
    const b = brassProfile();
    const rs = b.map(([r]) => r);
    expect(Math.min(...rs)).toBeLessThan(0);
    expect(Math.max(...rs)).toBeGreaterThan(railProfile()[0][0]);
  });
});
