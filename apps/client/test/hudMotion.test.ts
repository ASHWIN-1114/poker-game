// HUD feel (J.6, J.7): the timer heartbeat, count-up timing and the screen shake curve.
import { describe, expect, it } from "vitest";
import { beatIndex, beatPhase, beatScale, bigGrowth, countMs, LOW_MS } from "../src/shared/hudMotion";
import { shakeAngles, SHAKE_LIFE } from "../src/anim/dramaMotion";

describe("timer heartbeat", () => {
  it("is quiet until the last 5 s and after time runs out", () => {
    expect(beatIndex(9000)).toBe(-1);
    expect(beatIndex(LOW_MS)).toBe(-1);
    expect(beatIndex(0)).toBe(-1);
    expect(beatPhase(9000)).toBe(0);
  });
  it("beats once a second, then twice a second in the last 2 s: 7 beats in all", () => {
    const beats: number[] = [];
    let last = -1;
    for (let left = LOW_MS - 1; left > 0; left -= 10) {
      const b = beatIndex(left);
      if (b !== last) beats.push(left), (last = b);
    }
    expect(beats.length).toBe(7);
    const gaps = beats.slice(1).map((b, i) => beats[i] - b);
    expect(gaps.slice(0, 3).every((g) => Math.abs(g - 1000) <= 10)).toBe(true);
    expect(gaps.slice(3).every((g) => Math.abs(g - 500) <= 10)).toBe(true);
  });
  it("phase runs 0..1 inside each beat", () => {
    expect(beatPhase(LOW_MS - 1)).toBeCloseTo(0, 2);
    expect(beatPhase(4500)).toBeCloseTo(0.5, 5);
    expect(beatPhase(1750)).toBeCloseTo(0.5, 5);
  });
  it("pulses lub-dub and settles back to 1", () => {
    expect(beatScale(0)).toBeCloseTo(1.14, 2);
    expect(beatScale(0.22)).toBeGreaterThan(beatScale(0.2));
    expect(beatScale(1)).toBeCloseTo(1, 2);
    for (let p = 0; p <= 1; p += 0.01) expect(beatScale(p)).toBeLessThan(1.16);
  });
});

describe("count-ups", () => {
  it("count longer for bigger jumps, within 0.6..2x the base", () => {
    expect(countMs(10, 450)).toBeLessThan(countMs(1000, 450));
    expect(countMs(0, 450)).toBe(450 * 0.6);
    expect(countMs(1e12, 450)).toBe(900);
    expect(countMs(-500, 450)).toBe(countMs(500, 450));
  });
  it("big pop only when a number grows by half or more", () => {
    expect(bigGrowth(100, 120)).toBe(false);
    expect(bigGrowth(100, 150)).toBe(true);
    expect(bigGrowth(0, 40)).toBe(true);
    expect(bigGrowth(200, 100)).toBe(false);
  });
});

describe("screen shake", () => {
  const out = { pitch: 0, roll: 0 };
  it("is silent outside its life and at zero strength", () => {
    expect(shakeAngles(-0.1, 1, out)).toEqual({ pitch: 0, roll: 0 });
    expect(shakeAngles(SHAKE_LIFE, 1, out)).toEqual({ pitch: 0, roll: 0 });
    expect(shakeAngles(0.1, 0, out)).toEqual({ pitch: 0, roll: 0 });
  });
  it("stays under a degree and dies away", () => {
    let early = 0;
    let late = 0;
    for (let a = 0; a < SHAKE_LIFE; a += 0.002) {
      const { pitch, roll } = shakeAngles(a, 1, out);
      expect(Math.abs(pitch)).toBeLessThan(Math.PI / 180);
      expect(Math.abs(roll)).toBeLessThan(Math.PI / 180);
      if (a < 0.1) early = Math.max(early, Math.abs(pitch));
      if (a > 0.35) late = Math.max(late, Math.abs(pitch));
    }
    expect(late).toBeLessThan(early / 4);
  });
  it("writes into the object it is given (no allocation per frame)", () => {
    expect(shakeAngles(0.05, 1, out)).toBe(out);
  });
});
