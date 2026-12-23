// Deal and flip curves (anim/cardMotion.ts) and how Mover uses them (J.1).
import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { dealSpin, FLIP_OVERSHOOT, FLIP_SQUASH, FLIP_WINDUP, flipSquash, flipTurn, tossHeight } from "../src/anim/cardMotion";
import { Mover } from "../src/anim/motion";
import { CARD } from "../src/layout/layout";

const samples = (n = 400) => Array.from({ length: n + 1 }, (_, i) => i / n);

describe("flip curve", () => {
  it("starts where it was and ends exactly turned over", () => {
    expect(flipTurn(0)).toBe(0);
    expect(flipTurn(1)).toBe(1);
    expect(flipTurn(-1)).toBe(0);
    expect(flipTurn(2)).toBe(1);
  });

  it("winds up the wrong way a little first", () => {
    const wind = samples().filter((t) => t > 0 && t < FLIP_WINDUP).map(flipTurn);
    expect(Math.min(...wind)).toBeLessThan(-0.02);
    expect(Math.min(...wind)).toBeGreaterThan(-0.08);
  });

  it("snaps past flat by the overshoot, then settles", () => {
    const v = samples().map(flipTurn);
    const peak = Math.max(...v);
    expect(peak).toBeGreaterThan(1 + FLIP_OVERSHOOT * 0.9);
    expect(peak).toBeLessThanOrEqual(1 + FLIP_OVERSHOOT + 1e-9);
    // Over by the middle: the snap is quick.
    expect(flipTurn(0.5)).toBeGreaterThan(0.95);
    // The tail is calm: within 1% of flat over the last tenth.
    for (const t of samples().filter((t) => t > 0.9)) expect(Math.abs(flipTurn(t) - 1)).toBeLessThan(0.01);
  });

  it("has no jumps", () => {
    const v = samples(2000).map(flipTurn);
    for (let i = 1; i < v.length; i++) expect(Math.abs(v[i] - v[i - 1])).toBeLessThan(0.01);
  });

  it("squashes on the wind-up, stretches mid-snap, is back to 1 at both ends", () => {
    expect(flipSquash(0)).toBeCloseTo(1, 9);
    expect(flipSquash(1)).toBeCloseTo(1, 9);
    expect(flipSquash(FLIP_WINDUP / 2)).toBeCloseTo(1 - FLIP_SQUASH, 6);
    const v = samples().map(flipSquash);
    expect(Math.max(...v)).toBeGreaterThan(1.02);
    for (const s of v) {
      expect(s).toBeGreaterThanOrEqual(1 - FLIP_SQUASH - 1e-9);
      expect(s).toBeLessThanOrEqual(1 + FLIP_SQUASH);
    }
  });
});

describe("deal toss", () => {
  it("rises fast, lands before the slide ends", () => {
    expect(tossHeight(0)).toBe(0);
    expect(tossHeight(0.95)).toBe(0);
    expect(tossHeight(1)).toBe(0);
    const v = samples().map((t) => tossHeight(t));
    const peakAt = v.indexOf(Math.max(...v)) / (v.length - 1);
    expect(peakAt).toBeGreaterThan(0.25);
    expect(peakAt).toBeLessThan(0.45);
    for (const h of v) expect(h).toBeGreaterThanOrEqual(0);
  });

  it("unwinds its spin to zero, quick first", () => {
    expect(dealSpin(0, 1)).toBeCloseTo(Math.PI * 2, 9);
    expect(dealSpin(1, 1)).toBe(0);
    const v = samples().map((t) => dealSpin(t, 1));
    for (let i = 1; i < v.length; i++) expect(v[i]).toBeLessThanOrEqual(v[i - 1]);
    expect(dealSpin(0.5, 1)).toBeLessThan(Math.PI * 0.5);
  });
});

describe("Mover flips", () => {
  const euler = new THREE.Euler(0, 0, 0, "YXZ");
  const q = (x: number, y: number) => new THREE.Quaternion().setFromEuler(euler.set(x, y, 0, "YXZ"));
  const down = q(Math.PI / 2, 0.3);
  const up = q(-Math.PI / 2, 0.25);
  const at = new THREE.Vector3(0.2, 0.003, 0.1);

  const lowestCorner = (mv: Mover) => {
    let low = Infinity;
    for (const [x, y] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      const c = new THREE.Vector3((x * CARD.w) / 2, (y * CARD.h) / 2, 0)
        .multiply(new THREE.Vector3(mv.sx * mv.scale, mv.sy * mv.scale, mv.scale))
        .applyQuaternion(mv.quat)
        .add(mv.pos);
      low = Math.min(low, c.y);
    }
    return low;
  };

  it("turns over in place without a corner going through the felt, and ends exactly on target", () => {
    const mv = new Mover();
    mv.snap(at, down, 1);
    mv.moveTo(at, up, 1, 0, { dur: 0.5, arc: 0.05, flipRadius: CARD.h / 2 });
    let onEdge = false;
    for (let t = 0; t <= 0.5; t += 0.005) {
      mv.update(t);
      expect(lowestCorner(mv)).toBeGreaterThan(at.y - 0.004);
      const faceY = new THREE.Vector3(0, 0, 1).applyQuaternion(mv.quat).y;
      if (Math.abs(faceY) < 0.3) onEdge = true;
    }
    expect(onEdge).toBe(true);
    mv.update(1);
    expect(mv.moving).toBe(false);
    expect(Math.abs(mv.quat.dot(up))).toBeCloseTo(1, 6);
    expect(mv.pos.distanceTo(at)).toBeLessThan(1e-9);
    expect([mv.sx, mv.sy]).toEqual([1, 1]);
  });

  it("does not flip (or squash) when the card stays face down", () => {
    const mv = new Mover();
    mv.snap(at, down, 1);
    mv.moveTo(at.clone().setX(0.5), q(Math.PI / 2, 1), 1, 0, { dur: 0.4, flipRadius: CARD.h / 2 });
    for (let t = 0; t <= 0.4; t += 0.01) {
      mv.update(t);
      expect(new THREE.Vector3(0, 0, 1).applyQuaternion(mv.quat).y).toBeLessThan(-0.9);
      expect(mv.sy).toBe(1);
    }
  });

  it("only flips when asked (chips and the button never pass flipRadius)", () => {
    const mv = new Mover();
    mv.snap(at, down, 1);
    mv.moveTo(at, up, 1, 0, { dur: 0.4 });
    mv.update(0.05);
    expect(mv.sy).toBe(1);
  });

  it("a dealt card arrives with its spin fully unwound", () => {
    const mv = new Mover();
    const target = q(Math.PI / 2, 1.1);
    mv.snap(new THREE.Vector3(0.6, 0.02, -0.4), q(Math.PI / 2, 0.4), 0);
    mv.moveTo(at, target, 1, 0, { dur: 0.42, arc: 0.09, spin: 1, flipRadius: CARD.h / 2 });
    mv.update(0.21);
    expect(Math.abs(mv.quat.dot(target))).toBeLessThan(0.999);
    mv.update(0.42);
    expect(Math.abs(mv.quat.dot(target))).toBeCloseTo(1, 6);
  });
});
