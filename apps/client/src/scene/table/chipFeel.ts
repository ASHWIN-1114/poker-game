// Chip and dealer-puck shapes, kept pure so they can be tested (test/chipFeel.test.ts).
// A chip is a lathe-turned clay disc: flat faces, a rounded bevel and a straight band. `aPart` is 1 on the
// flat faces (where the inlay and value are drawn) and 0 on the band and bevel (where the edge spots go).
// Face UVs are planar (u along +x, v towards −z, so the value reads upright from the camera at +z);
// edge UVs run 0–1 round the chip in u and up it in v.
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { CHIP } from "../../layout/layout";

/** Bevel radius as a share of the chip's height. */
const BEVEL = 0.28;
const BEVEL_SEGS = 2;
/** Segments round the chip (smooth normals do the rest): 24 still reads round at chip size and keeps a full pot under the triangle budget. */
const AROUND = 24;

/** The edge profile, bottom of the bevel → band → top of the bevel, resting on y = 0. */
export function chipProfile(r: number, h: number, bevel = h * BEVEL): THREE.Vector2[] {
  const pts: THREE.Vector2[] = [];
  const arc = (cy: number, a0: number, a1: number) => {
    for (let i = 0; i <= BEVEL_SEGS; i++) {
      const a = a0 + ((a1 - a0) * i) / BEVEL_SEGS;
      pts.push(new THREE.Vector2(r - bevel + Math.cos(a) * bevel, cy + Math.sin(a) * bevel));
    }
  };
  arc(bevel, -Math.PI / 2, 0);
  arc(h - bevel, 0, Math.PI / 2);
  return pts;
}

/**
 * A bevelled disc of radius `r` and height `h`, resting on y = 0, with `aPart` and the UVs above.
 * With `groups`, it has 3 material groups (edge, top, bottom), for the dealer puck.
 */
export function chipGeometry(r = CHIP.r, h = CHIP.h, bevel = h * BEVEL, groups = false): THREE.BufferGeometry {
  const edge = new THREE.LatheGeometry(chipProfile(r, h, bevel), AROUND);
  const euv = edge.attributes.uv as THREE.BufferAttribute;
  const epos = edge.attributes.position as THREE.BufferAttribute;
  const enor = edge.attributes.normal as THREE.BufferAttribute;
  const n = new THREE.Vector3();
  for (let i = 0; i < epos.count; i++) {
    euv.setY(i, epos.getY(i) / h);
    // LatheGeometry leaves short normals where the bevel arcs meet the band; make them unit length.
    n.fromBufferAttribute(enor, i).normalize();
    enor.setXYZ(i, n.x, n.y, n.z);
  }
  const face = (up: boolean) => {
    const f = new THREE.CircleGeometry(r - bevel, AROUND);
    f.rotateX(up ? -Math.PI / 2 : Math.PI / 2);
    f.translate(0, up ? h : 0, 0);
    const p = f.attributes.position as THREE.BufferAttribute;
    const uv = f.attributes.uv as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) uv.setXY(i, 0.5 + p.getX(i) / (2 * r), 0.5 - p.getZ(i) / (2 * r));
    return f;
  };
  const parts = [edge, face(true), face(false)];
  parts.forEach((g, k) => g.setAttribute("aPart", new THREE.Float32BufferAttribute(new Array(g.attributes.position.count).fill(k ? 1 : 0), 1)));
  const g = mergeGeometries(parts, groups)!;
  parts.forEach((p) => p.dispose());
  return g;
}

/**
 * What chips cast shadows with: a plain 10-sided prism just inside the chip. The real chip mesh casts no
 * shadow, so a big pot costs ~36 triangles a chip in the shadow pass instead of the full bevelled mesh.
 */
export function chipShadowGeometry(r = CHIP.r, h = CHIP.h) {
  return new THREE.CylinderGeometry(r * 0.96, r * 0.96, h, 10, 1).translate(0, h / 2, 0);
}

/** The dealer puck: thicker and wider than a chip, with a fuller bevel (brass rim, ivory top). */
export const PUCK = { r: 0.046, h: 0.022, bevel: 0.0075 };
export const puckGeometry = () => chipGeometry(PUCK.r, PUCK.h, PUCK.bevel, true);

/** Text for each chip value's inlay, in CHIP_VALUES order. */
export const chipLabel = (value: number) => (value >= 1000 ? `${value / 1000}K` : String(value));
