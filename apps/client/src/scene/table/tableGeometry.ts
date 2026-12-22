// Table geometry built from code (no model files, no textures): every part is a 2D profile swept
// around the stadium from layout.ts `TABLE`, so the seat spots stay exact. Four meshes in all:
// felt, padded rail, brushed-brass inner edge, and the base (apron + pedestal merged).
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { stadium, TABLE } from "../../layout/layout";

/** One profile point: `r` = distance out from the felt edge (TABLE.radius), `y` = height. */
export type ProfilePoint = [r: number, y: number];

export function stadiumShape(r: number, half = TABLE.half) {
  const s = new THREE.Shape();
  s.moveTo(-half, -r);
  s.lineTo(half, -r);
  s.absarc(half, 0, r, -Math.PI / 2, Math.PI / 2, false);
  s.lineTo(-half, r);
  s.absarc(-half, 0, r, Math.PI / 2, (3 * Math.PI) / 2, false);
  return s;
}

/** Length of the stadium at the felt edge (the `u` texture coordinate runs 0 → this). */
export const RAIL_PERIMETER = 4 * TABLE.half + 2 * Math.PI * TABLE.radius;

/**
 * Sweeps `profile` once around the table as a closed ring. Offsetting a stadium point along its
 * normal stays exactly on the parallel stadium, so the sweep follows the layout's shape. The seam is
 * at the far side (t = 0.5). uv: u = distance along the felt edge, v = 0 → 1 along the profile.
 */
export function sweepRing(profile: ProfilePoint[], segments = 256) {
  const n = profile.length;
  const lengths = [0];
  for (let i = 1; i < n; i++) lengths.push(lengths[i - 1] + Math.hypot(profile[i][0] - profile[i - 1][0], profile[i][1] - profile[i - 1][1]));
  const total = lengths[n - 1] || 1;
  // Profile normals (outward from the swept solid): tangent (dr, dy) turned to (−dy, dr).
  const pn = profile.map((_, i) => {
    const a = profile[Math.max(0, i - 1)];
    const b = profile[Math.min(n - 1, i + 1)];
    const dr = b[0] - a[0];
    const dy = b[1] - a[1];
    const l = Math.hypot(dr, dy) || 1;
    return [-dy / l, dr / l];
  });
  const rows = segments + 1;
  const pos = new Float32Array(rows * n * 3);
  const nor = new Float32Array(rows * n * 3);
  const uv = new Float32Array(rows * n * 2);
  for (let s = 0; s < rows; s++) {
    const t = 0.5 + s / segments;
    const { p, n: out } = stadium(t, 0);
    for (let i = 0; i < n; i++) {
      const k = s * n + i;
      const [r, y] = profile[i];
      pos.set([p.x + out.x * r, y, p.z + out.z * r], k * 3);
      nor.set([out.x * pn[i][0], pn[i][1], out.z * pn[i][0]], k * 3);
      uv.set([(s / segments) * RAIL_PERIMETER, lengths[i] / total], k * 2);
    }
  }
  const index: number[] = [];
  for (let s = 0; s < segments; s++)
    for (let i = 0; i < n - 1; i++) {
      const a = s * n + i;
      const b = a + n;
      index.push(a, b, a + 1, b, b + 1, a + 1); // counter-clockwise seen from outside the solid
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.BufferAttribute(nor, 3));
  g.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  g.setIndex(index);
  return g;
}

/** Height of the top of the padded rail. */
export const RAIL_TOP = 0.105;

/** Cross-section of the padded rail: a puffy superellipse over the full rail width. */
export function railProfile(steps = 28): ProfilePoint[] {
  const inner = 0.006;
  const c = (inner + TABLE.rail) / 2;
  const w = (TABLE.rail - inner) / 2;
  const out: ProfilePoint[] = [];
  for (let i = 0; i <= steps; i++) {
    const a = Math.PI * (1 - i / steps); // inner bottom → over the top → outer bottom
    const cos = Math.cos(a);
    const sin = Math.max(0, Math.sin(a));
    out.push([c + w * Math.sign(cos) * Math.abs(cos) ** 0.85, RAIL_TOP * sin ** 0.8]);
  }
  return out;
}

/** Cross-section of the brushed-brass edge between the felt and the rail: a low half-round. */
export function brassProfile(steps = 10): ProfilePoint[] {
  const from = -0.022;
  const to = 0.02;
  const out: ProfilePoint[] = [];
  for (let i = 0; i <= steps; i++) {
    const a = Math.PI * (1 - i / steps);
    out.push([(from + to) / 2 + ((to - from) / 2) * Math.cos(a), 0.02 * Math.sin(a) ** 0.7]);
  }
  return out;
}

/** The apron under the rail, tucking in under the table. */
const APRON: ProfilePoint[] = [
  [TABLE.rail - 0.004, 0.002],
  [TABLE.rail + 0.004, -0.02],
  [TABLE.rail - 0.012, -0.16],
  [TABLE.rail - 0.05, -0.2],
  [-0.35, -0.22],
];

/** Apron + pedestal (two columns and feet) as one geometry, so the base is a single draw. */
export function baseGeometry() {
  const parts: THREE.BufferGeometry[] = [sweepRing(APRON, 192)];
  for (const x of [-0.55, 0.55]) {
    parts.push(new THREE.CylinderGeometry(0.09, 0.14, 0.5, 24, 1, true).translate(x, -0.46, 0));
    parts.push(new THREE.CylinderGeometry(0.34, 0.38, 0.05, 32).translate(x, -0.735, 0));
  }
  const merged = mergeGeometries(parts.map((g) => (g.index ? g : g.toNonIndexed())));
  for (const g of parts) g.dispose();
  return merged!;
}

/** Flat felt with UVs = table-local x/z in world units. */
export function feltGeometry() {
  const g = new THREE.ShapeGeometry(stadiumShape(TABLE.radius + 0.008), 64);
  g.rotateX(-Math.PI / 2);
  return g;
}

/** Everything the table draws: one entry per mesh (one draw call each). */
export function tableGeometries() {
  return {
    felt: feltGeometry(),
    rail: sweepRing(railProfile()),
    brass: sweepRing(brassProfile()),
    base: baseGeometry(),
  };
}
