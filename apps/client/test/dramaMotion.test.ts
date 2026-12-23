// The big-moment curves (J.3, J.4) and how hard each moment pushes the camera.
import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { flare, peelOffset, pushAmount, PUSH_RELEASE, windup } from "../src/anim/dramaMotion";
import { riverPush, shovePush } from "../src/director/drama";

describe("camera push", () => {
  it("rises, holds for its life, then eases home", () => {
    expect(pushAmount(-0.1, 1)).toBe(0);
    expect(pushAmount(0, 1)).toBe(0);
    expect(pushAmount(0.2, 1)).toBeGreaterThan(0.5);
    expect(pushAmount(0.6, 1)).toBe(1);
    expect(pushAmount(1 + PUSH_RELEASE / 2, 1)).toBeCloseTo(0.5, 5);
    expect(pushAmount(1 + PUSH_RELEASE, 1)).toBe(0);
    expect(pushAmount(5, 1)).toBe(0);
  });
  it("never jumps (smooth from start to rest)", () => {
    let prev = 0;
    for (let a = 0; a <= 2; a += 0.005) {
      const p = pushAmount(a, 1.2);
      expect(Math.abs(p - prev)).toBeLessThan(0.05);
      expect(p).toBeGreaterThanOrEqual(0);
      expect(p).toBeLessThanOrEqual(1);
      prev = p;
    }
  });
  it("a short push still reaches full strength", () => {
    expect(pushAmount(0.2, 0.4)).toBe(1);
  });
});

describe("all-in wind-up", () => {
  it("starts and ends flat, coils up in between", () => {
    expect(windup(0).lift).toBe(0);
    expect(windup(1).lift).toBeCloseTo(0, 6);
    expect(windup(0.75).lift).toBe(1);
    for (let t = 0; t <= 1; t += 0.01) {
      const w = windup(t);
      expect(Math.abs(w.shake)).toBeLessThanOrEqual(w.lift + 1e-9);
    }
  });
});

describe("light flare", () => {
  it("flashes fast and is gone after a second or so", () => {
    expect(flare(-0.01)).toBe(0);
    expect(flare(0.05)).toBeCloseTo(1, 5);
    expect(flare(0.3)).toBeLessThan(0.4);
    expect(flare(1.2)).toBeCloseTo(0, 6);
    expect(flare(2)).toBe(0);
  });
});

describe("river squeeze", () => {
  it("peels about the near edge, which stays on the felt", () => {
    const half = 0.1;
    for (const a of [0, 0.2, 0.42]) {
      const { dy, dz } = peelOffset(a, half);
      // Face-down card (local +y = world +z), then peeled by `a` about world x.
      const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), a).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI / 2));
      const centre = new THREE.Vector3(0, dy, dz);
      const near = new THREE.Vector3(0, half, 0).applyQuaternion(q).add(centre);
      const far = new THREE.Vector3(0, -half, 0).applyQuaternion(q).add(centre);
      expect(near.y).toBeCloseTo(0, 6);
      expect(near.z).toBeCloseTo(half, 6);
      expect(far.y).toBeCloseTo(2 * half * Math.sin(a), 6);
    }
  });
});

describe("how hard big moments push", () => {
  it("every all-in pushes in, bigger shoves further", () => {
    expect(shovePush(20, 10)).toBeGreaterThanOrEqual(0.6);
    expect(shovePush(2000, 10)).toBe(1);
    expect(shovePush(2000, 10)).toBeGreaterThan(shovePush(100, 10));
  });
  it("the river pushes on all-in runouts and big pots only", () => {
    expect(riverPush(10, 10, true)).toBe(1);
    expect(riverPush(60, 10, false)).toBe(0);
    expect(riverPush(400, 10, false)).toBeGreaterThanOrEqual(0.4);
    expect(riverPush(4000, 10, false)).toBe(1);
  });
});

describe("board drama in the director script (J.4)", async () => {
  const { script } = await import("../src/director/script");
  const { emptySeat, MAX_SEATS } = await import("../src/state/stage");
  const { T } = await import("@poker/protocol");
  type St = import("../src/state/stage").Stage;
  const base = (pot: number): St =>
    ({ handNo: 1, button: 0, board: ["Ah", "Kd", "7c", "2s"], pot, potKick: 0, highlight: [], banner: null, award: null, focus: null, stamp: null, flopPile: false, squeeze: null, crack: null, seats: Array.from({ length: MAX_SEATS }, (_, i) => emptySeat(i)) }) as St;
  const view = { settings: { bigBlind: 10 }, members: [], seats: [] } as never;
  const play = (ev: object, st: St) => {
    const looks: St[] = [];
    let ms = 0;
    let id = 0;
    for (const s of script(ev as never, view, { get: () => st, now: 0, nextId: () => ++id })) {
      if (s.kind === "set") looks.push((st = { ...st, ...s.fn(st) }));
      if (s.kind === "wait") ms += s.ms;
    }
    return { looks, ms, st };
  };

  it("the flop lands as a pile, then fans out", () => {
    const { looks, st } = play({ type: "street", street: "flop", cards: ["Ah", "Kd", "7c"], runout: false }, { ...base(0), board: [] });
    expect(looks.some((l) => l.flopPile && l.board.length === 3)).toBe(true);
    expect(st.flopPile).toBe(false);
    expect(st.board).toEqual(["Ah", "Kd", "7c"]);
  });

  it("an all-in river is squeezed: face down, peeled, then turned, with the camera pushed in on the board", () => {
    const { looks, ms, st } = play({ type: "street", street: "river", cards: ["9h"], runout: true }, base(100));
    const order = looks.map((l) => l.squeeze).filter((x, i, a) => x !== a[i - 1]);
    expect(order).toEqual([null, "down", "peel", null]);
    expect(st.focus?.seat).toBeNull();
    expect(st.focus?.strength).toBe(1);
    // The push lasts as long as the river does.
    expect(st.focus!.ms).toBeGreaterThanOrEqual(ms - T.gather);
  });

  it("a small river is neither squeezed nor pushed; a big one is pushed", () => {
    const small = play({ type: "street", street: "river", cards: ["9h"], runout: false }, base(60));
    expect(small.looks.every((l) => l.squeeze === null)).toBe(true);
    expect(small.st.focus).toBeNull();
    expect(play({ type: "street", street: "river", cards: ["9h"], runout: false }, base(2000)).st.focus).not.toBeNull();
  });

  it("an all-in winds up with a push on the shover, and stamps when the chips land", () => {
    const seats = base(30).seats.map((s) => ({ ...s, stack: 500 }));
    const { looks, st } = play({ type: "action", seat: 3, action: "raise", to: 500, amount: 500, allIn: true }, { ...base(30), seats });
    expect(looks[0].focus).toMatchObject({ seat: 3, windupMs: T.allInWindup });
    expect(looks[0].seats[3].bet).toBe(0); // chips haven't moved during the wind-up
    expect(st.stamp?.seat).toBe(3);
    expect(st.stamp?.id).toBe(st.focus?.id);
  });
});
