import { describe, expect, it } from "vitest";
import { blendWeight, contactsCrossed, kick, mascotSprings, spring, squashScale, stepSpring, updateSprings } from "../src/scene/mascotMotion";

describe("mascot secondary motion", () => {
  it("a spring settles on its target", () => {
    const s = spring(0);
    for (let i = 0; i < 300; i++) stepSpring(s, 1, 1 / 60, 3, 0.4);
    expect(s.x).toBeCloseTo(1, 3);
    expect(Math.abs(s.v)).toBeLessThan(1e-3);
  });

  it("an underdamped spring overshoots (it wobbles), a critically damped one does not", () => {
    const loose = spring(0);
    const firm = spring(0);
    let maxLoose = 0;
    let maxFirm = 0;
    for (let i = 0; i < 240; i++) {
      stepSpring(loose, 1, 1 / 60, 3, 0.25);
      stepSpring(firm, 1, 1 / 60, 3, 1);
      maxLoose = Math.max(maxLoose, loose.x);
      maxFirm = Math.max(maxFirm, firm.x);
    }
    expect(maxLoose).toBeGreaterThan(1.2);
    expect(maxFirm).toBeLessThanOrEqual(1.0001);
  });

  it("a long frame (a hitch) never explodes the spring", () => {
    const s = spring(0);
    stepSpring(s, 1, 2, 5, 0.3);
    expect(Number.isFinite(s.x)).toBe(true);
    expect(Math.abs(s.x)).toBeLessThan(3);
  });

  it("squash keeps the volume", () => {
    for (const k of [0.8, 0.9, 1, 1.1, 1.3]) {
      const { xz, y } = squashScale(k);
      expect(xz * xz * y).toBeCloseTo(1, 6);
    }
    expect(squashScale(5).y).toBe(1.5);
  });

  it("a kick squashes, then springs back past rest and settles", () => {
    const m = mascotSprings();
    kick(m, -1.5);
    let min = 0;
    let max = 0;
    for (let i = 0; i < 240; i++) {
      updateSprings(m, 1 / 60, 0, 0, 0);
      min = Math.min(min, m.squash.x);
      max = Math.max(max, m.squash.x);
    }
    expect(min).toBeLessThan(-0.05);
    expect(max).toBeGreaterThan(0.01);
    expect(Math.abs(m.squash.x)).toBeLessThan(0.002);
  });

  it("the head lags against the body swing and the look is clamped", () => {
    const m = mascotSprings();
    for (let i = 0; i < 30; i++) updateSprings(m, 1 / 60, 2, 0, 3);
    expect(m.headZ.x).toBeGreaterThan(0);
    expect(m.look.x).toBeLessThanOrEqual(0.6 + 0.05);
  });

  it("contacts are counted once as the clip time passes them", () => {
    expect(contactsCrossed("check", 0, 0.29)).toBe(0);
    expect(contactsCrossed("check", 0.29, 0.31)).toBe(1);
    expect(contactsCrossed("check", 0, 1)).toBe(2);
    expect(contactsCrossed("idle", 0, 9)).toBe(0);
    expect(contactsCrossed("bet", 0.6, 0.5)).toBe(0);
  });

  it("blend weights ease in and out", () => {
    expect(blendWeight(0, 0.3)).toBe(0);
    expect(blendWeight(0.3, 0.3)).toBe(1);
    expect(blendWeight(0.15, 0.3)).toBeCloseTo(0.5, 6);
    expect(blendWeight(0.03, 0.3)).toBeLessThan(0.1);
  });

  it("updates allocate nothing new (same spring objects every frame)", () => {
    const m = mascotSprings();
    const before = m.squash;
    for (let i = 0; i < 100; i++) updateSprings(m, 1 / 60, 1, 1, 0.2);
    expect(m.squash).toBe(before);
  });
});
