// Action juice (J.2): chip tumble and settle, felt ripples, toss shapes, and that each sound is
// played when its chips touch down, inside the director's pause for that event.
import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { T, type RoomEvent, type RoomView } from "@poker/protocol";
import { rippleRing, tumbleAngle } from "../src/anim/actionMotion";
import { tossHeight } from "../src/anim/cardMotion";
import { Mover } from "../src/anim/motion";
import { ACTION_MOTION, landMs } from "../src/shared/actionTiming";
import { script, type Step } from "../src/director/script";
import { emptySeat, MAX_SEATS, type Stage } from "../src/state/stage";
import { CHIP } from "../src/layout/layout";

const samples = (n = 400) => Array.from({ length: n + 1 }, (_, i) => i / n);

describe("chip tumble", () => {
  it("makes whole turns in the air and is flat at touchdown and at rest", () => {
    const land = 0.55;
    expect(tumbleAngle(0, land, 1, 0.2)).toBe(0);
    expect(Math.cos(tumbleAngle(land - 1e-9, land, 1, 0.2))).toBeCloseTo(1, 5);
    expect(tumbleAngle(land, land, 1, 0.2)).toBeCloseTo(0, 9);
    expect(tumbleAngle(1, land, 1, 0.2)).toBeCloseTo(0, 9);
  });

  it("wobbles after touchdown, never past the wobble, dying away", () => {
    const land = 0.55;
    const after = samples().filter((t) => t >= land).map((t) => tumbleAngle(t, land, 1, 0.2));
    expect(Math.max(...after.map(Math.abs))).toBeLessThanOrEqual(0.2);
    expect(Math.max(...after.map(Math.abs))).toBeGreaterThan(0.08);
    const late = samples().filter((t) => t > 0.9).map((t) => Math.abs(tumbleAngle(t, land, 1, 0.2)));
    expect(Math.max(...late)).toBeLessThan(0.02);
  });
});

describe("toss shapes", () => {
  it("touch down at `land` and stay down", () => {
    for (const shape of [0.75, 1.8]) {
      expect(tossHeight(0, 0.5, shape)).toBe(0);
      expect(tossHeight(0.5, 0.5, shape)).toBe(0);
      expect(tossHeight(0.8, 0.5, shape)).toBe(0);
    }
  });

  it("a slam peaks late and falls faster than a toss", () => {
    const peakAt = (shape: number) => samples().reduce((b, t) => (tossHeight(t, 0.5, shape) > tossHeight(b, 0.5, shape) ? t : b), 0);
    expect(peakAt(1.8)).toBeGreaterThan(peakAt(0.75) + 0.1);
    // Over the last tenth before touchdown, the slam loses more height.
    const drop = (shape: number) => tossHeight(0.45, 0.5, shape) - tossHeight(0.5, 0.5, shape);
    expect(drop(1.8)).toBeGreaterThan(drop(0.75));
  });

  it("keeps the deal toss as it was by default", () => {
    expect(tossHeight(0.5)).toBeCloseTo(Math.sin(Math.PI * Math.pow(0.56, 0.75)), 9);
  });
});

describe("Mover with tumble and late scale", () => {
  it("a tumbling chip never dips under the felt and lands flat", () => {
    const m = new Mover();
    const id = new THREE.Quaternion();
    m.snap(new THREE.Vector3(0, 0.01, 0), id, 1);
    m.moveTo(new THREE.Vector3(0.5, 0.01, 0), id, 1, 0, { dur: 0.42, land: 0.55, arc: 0.1, tumble: 1, wobble: 0.16, tumbleRadius: CHIP.r });
    const up = new THREE.Vector3();
    for (let i = 0; i <= 200; i++) {
      m.update((i / 200) * 0.42);
      // Lowest rim point of a disc of radius r tilted by the chip's rotation.
      up.set(0, 1, 0).applyQuaternion(m.quat);
      const lowest = m.pos.y - CHIP.r * Math.sqrt(Math.max(0, 1 - up.y * up.y));
      expect(lowest).toBeGreaterThan(-1e-3);
    }
    expect(m.moving).toBe(false);
    expect(Math.abs(m.quat.dot(id))).toBeCloseTo(1, 6);
  });

  it("holds its size until scaleFrom, then shrinks to the target", () => {
    const m = new Mover();
    const q = new THREE.Quaternion();
    m.snap(new THREE.Vector3(), q, 1);
    m.moveTo(new THREE.Vector3(1, 0, 0), q, 0, 0, { dur: 1, scaleFrom: 0.78 });
    m.update(0.7);
    expect(m.scale).toBe(1);
    m.update(0.9);
    expect(m.scale).toBeLessThan(1);
    m.update(1);
    expect(m.scale).toBe(0);
  });
});

describe("ripple", () => {
  it("spreads out, flashes in and fades, and is gone outside its life", () => {
    expect(rippleRing(-0.1).alpha).toBe(0);
    expect(rippleRing(1.1).alpha).toBe(0);
    expect(rippleRing(1).alpha).toBe(0);
    const r = samples().map((a) => rippleRing(a).radius);
    for (let i = 1; i < r.length; i++) expect(r[i]).toBeGreaterThanOrEqual(r[i - 1]);
    expect(Math.max(...samples().map((a) => rippleRing(a).alpha))).toBeGreaterThan(0.8);
  });
});

describe("action timing", () => {
  it("every touchdown fits inside the director's pause for it", () => {
    expect(landMs(ACTION_MOTION.post)).toBeLessThanOrEqual(T.post);
    expect(landMs(ACTION_MOTION.toss)).toBeLessThanOrEqual(T.bet);
    expect(landMs(ACTION_MOTION.slam)).toBeLessThanOrEqual(T.bet);
    expect(landMs(ACTION_MOTION.sweep)).toBeLessThanOrEqual(Math.min(T.gather, T.gatherFinal, T.returnChips));
  });

  it("folded cards land with the fold sound's second hit (~140 ms)", () => {
    expect(Math.abs(landMs(ACTION_MOTION.fold) - 140)).toBeLessThanOrEqual(20);
  });

  const stage = (): Stage =>
    ({ handNo: 1, button: 0, board: [], pot: 30, potKick: 0, highlight: [], banner: null, award: null, seats: Array.from({ length: MAX_SEATS }, (_, i) => ({ ...emptySeat(i), stack: 1000 })) }) as unknown as Stage;
  const view = { settings: { bigBlind: 20 }, members: [], seats: [] } as unknown as RoomView;
  const run = (ev: RoomEvent) => {
    let st = stage();
    const steps: Step[] = [];
    for (const s of script(ev, view, { get: () => st, now: 0, nextId: () => 1 })) {
      steps.push(s);
      if (s.kind === "set") st = { ...st, ...s.fn(st) };
    }
    return steps;
  };

  it("plays the chip sound when the chips land, and keeps the event's total pause", () => {
    const cases: [RoomEvent, number, number][] = [
      [{ type: "action", seat: 2, action: "bet", to: 40, amount: 40, allIn: false } as RoomEvent, landMs(ACTION_MOTION.toss), T.bet],
      [{ type: "action", seat: 2, action: "raise", to: 80, amount: 80, allIn: false } as RoomEvent, landMs(ACTION_MOTION.slam), T.bet],
      // An all-in winds up first (J.3), then slams.
      [{ type: "action", seat: 2, action: "raise", to: 1000, amount: 1000, allIn: true } as RoomEvent, T.allInWindup + landMs(ACTION_MOTION.slam), T.allInWindup + T.allIn],
      [{ type: "post", seat: 1, kind: "bb", amount: 20, allIn: false } as RoomEvent, landMs(ACTION_MOTION.post), T.post],
    ];
    for (const [ev, land, total] of cases) {
      const steps = run(ev);
      const firstSfx = steps.findIndex((s) => s.kind === "sfx");
      const before = steps.slice(0, firstSfx).reduce((a, s) => a + (s.kind === "wait" ? s.ms : 0), 0);
      const all = steps.reduce((a, s) => a + (s.kind === "wait" ? s.ms : 0), 0);
      expect(before).toBe(land);
      expect(all).toBe(total);
    }
  });
});
