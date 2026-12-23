// Showdown (J.5): the split crack, the pot cascade and its drain, the rank sting, and the director's
// showdown and award steps (ordered reveals, every winner's five lit, crack before the pour).
import { describe, expect, it } from "vitest";
import { T } from "@poker/protocol";
import { crackSpread, drainLeft } from "../src/anim/showdownMotion";
import { ACTION_MOTION, CASCADE, cascadeCount, cascadeLastMs, landMs } from "../src/shared/actionTiming";
import { recipe, stingNotes } from "../src/audio/mixer";
import { script, type Step } from "../src/director/script";
import { emptySeat, MAX_SEATS, type Stage } from "../src/state/stage";

describe("split crack", () => {
  it("starts as one pile, springs past its spot once, and settles exactly on it", () => {
    expect(crackSpread(0).spread).toBeCloseTo(0, 6);
    expect(crackSpread(1).spread).toBeCloseTo(1, 6);
    const xs = Array.from({ length: 101 }, (_, i) => crackSpread(i / 100).spread);
    const peak = Math.max(...xs);
    expect(peak).toBeGreaterThan(1.03);
    expect(peak).toBeLessThan(1.2);
    // Never jumps between two frames' worth of t.
    for (let i = 1; i < xs.length; i++) expect(Math.abs(xs[i] - xs[i - 1])).toBeLessThan(0.1);
  });

  it("hops once at the break and is back on the felt after", () => {
    expect(crackSpread(0).hop).toBeCloseTo(0, 6);
    expect(crackSpread(0.15).hop).toBeCloseTo(1, 6);
    for (const t of [0.3, 0.5, 0.9, 1]) expect(crackSpread(t).hop).toBe(0);
  });
});

describe("pot cascade", () => {
  it("pours more chips for a bigger share, 4 to 14", () => {
    expect(cascadeCount(0, 10)).toBe(0);
    expect(cascadeCount(10, 10)).toBe(CASCADE.min);
    expect(cascadeCount(1_000_000, 10)).toBe(CASCADE.max);
    let last = 0;
    for (const a of [10, 40, 160, 640, 2560, 10240]) {
      const n = cascadeCount(a, 10);
      expect(n).toBeGreaterThanOrEqual(last);
      last = n;
    }
  });

  it("the longest stream has landed well inside the award pause", () => {
    expect(cascadeLastMs(CASCADE.max)).toBeLessThan(T.award - 300);
    expect(cascadeLastMs(1)).toBe(landMs(ACTION_MOTION.cascade));
  });

  it("the pile drains in steps from full to empty as its chips leave", () => {
    const n = 8;
    expect(drainLeft(0, n, CASCADE.stagger)).toBe(1);
    expect(drainLeft(n * CASCADE.stagger, n, CASCADE.stagger)).toBe(0);
    let last = 1;
    for (let t = 0; t <= 0.5; t += 0.01) {
      const left = drainLeft(t, n, CASCADE.stagger);
      expect(left).toBeLessThanOrEqual(last);
      expect(Math.round(left * 5)).toBeCloseTo(left * 5, 6);
      last = left;
    }
  });
});

describe("rank sting", () => {
  it("is silent for high card and grows with the hand (pair < quads)", () => {
    expect(stingNotes(0)).toEqual([]);
    let count = 0;
    let top = 0;
    for (let k = 1; k <= 9; k++) {
      const notes = stingNotes(k);
      const peak = Math.max(...notes.map((n) => n.freq));
      expect(notes.length).toBeGreaterThanOrEqual(count);
      expect(peak).toBeGreaterThan(top);
      count = notes.length;
      top = peak;
      for (const n of notes) expect(n.gain).toBeLessThanOrEqual(0.2);
      // The run is over before the next hand turns up.
      expect(Math.max(...notes.map((n) => n.at))).toBeLessThan(T.reveal / 1000);
    }
    expect(stingNotes(1).length).toBeLessThan(stingNotes(7).length);
  });

  it("the recipe carries the tier through the 0..1 size", () => {
    for (let k = 0; k <= 9; k++) expect(recipe("sting", k / 9)).toEqual([{ synth: "sting", gain: 1, tier: k }]);
  });
});

describe("showdown in the director script (J.5)", () => {
  const base = (pot: number): Stage => ({
    handNo: 1,
    button: 0,
    board: ["Ah", "Kd", "7c", "2s", "9h"],
    pot,
    potKick: 0,
    highlight: [],
    banner: null,
    award: null,
    focus: null,
    stamp: null,
    flopPile: false,
    squeeze: null,
    crack: null,
    seats: Array.from({ length: MAX_SEATS }, (_, i) => ({ ...emptySeat(i), memberId: `m${i}`, inHand: i < 3, stack: 500 })),
  });
  const reveal = (seat: number, handName: string, cards: string[]) => ({ seat, hole: cards.slice(0, 2), handName, cards });
  const view = (revealed: ReturnType<typeof reveal>[]) =>
    ({ settings: { bigBlind: 10 }, members: [], seats: [], hand: { revealed } }) as never;
  const play = (ev: object, st: Stage, v: never) => {
    const steps: { step: Step; st: Stage }[] = [];
    let id = 0;
    for (const s of script(ev as never, v, { get: () => st, now: 0, nextId: () => ++id })) {
      if (s.kind === "set") st = { ...st, ...s.fn(st) };
      steps.push({ step: s, st });
    }
    const ms = steps.reduce((a, x) => a + (x.step.kind === "wait" ? x.step.ms : 0), 0);
    return { steps, ms, st };
  };

  it("turns hands up in order, each with its sting, holding a breath before the last", () => {
    const reveals = [reveal(1, "Pair of Nines", ["9c", "3d"]), reveal(2, "Two Pair", ["Kc", "7d"]), reveal(0, "Four of a Kind", ["9s", "9d"])];
    const { steps, ms } = play({ type: "showdown", reveals }, base(300), view([]));
    // First the camera goes up over the table (Y12), with no hand turned up yet...
    const sets = steps.filter((x) => x.step.kind === "set");
    expect(sets[0].st.overview).toBe(true);
    expect(sets[0].st.seats.some((s) => s.hole)).toBe(false);
    // ...then each set turns up exactly the next hand in the server's order.
    const upAfter = sets.slice(1).map((x) => x.st.seats.filter((s) => s.hole).map((s) => s.seat));
    expect(upAfter.map((u) => u.length)).toEqual([1, 2, 3]);
    expect(upAfter[0]).toEqual([1]);
    expect(upAfter[1]).toEqual([1, 2]);
    const stings = steps.flatMap((x) => (x.step.kind === "sfx" && x.step.name === "sting" ? [x.step.size!] : []));
    expect(stings).toEqual([1 / 9, 2 / 9, 7 / 9]);
    expect(ms).toBe(3 * T.reveal + T.revealLast);
    // The extra beat comes right before the last hand, not the first.
    const kinds = steps.map((x) => x.step.kind);
    const lastSet = kinds.lastIndexOf("set");
    expect(steps[lastSet - 1].step).toEqual({ kind: "wait", ms: T.revealLast });
  });

  it("the view from above (Y12) lasts until the next hand is dealt", () => {
    const { st } = play({ type: "award", pot: 0, amount: 60, winners: [{ seat: 0, amount: 60 }], handName: null }, base(60), view([]));
    expect(st.overview).toBe(true);
    const dealt = { settings: { bigBlind: 10 }, members: [], seats: [], hand: { revealed: [], players: [], button: 0 } } as never;
    const next = play({ type: "handStart", handNo: 2 }, st, dealt);
    expect(next.st.overview).toBe(false);
  });

  it("a lone showdown winner: the camera cuts in, their five glow, the pot pours for the whole award", () => {
    const win = reveal(2, "Two Pair", ["Kc", "7d", "Ah", "Kd", "7c"]);
    const { st, ms, steps } = play({ type: "award", pot: 0, amount: 300, winners: [{ seat: 2, amount: 300 }], handName: "Two Pair" }, base(300), view([win, reveal(1, "Pair", ["9c", "3d", "Ah", "Kd", "9h"])]));
    expect(st.focus?.seat).toBe(2);
    expect(st.overview).toBe(true);
    expect(st.highlight).toEqual(win.cards);
    expect(st.crack).toBeNull();
    expect(steps.every((x) => x.st.crack === null)).toBe(true);
    expect(st.pot).toBe(0);
    expect(st.seats[2].stack).toBe(800);
    expect(ms).toBe(T.award);
    // The chip clatter waits for the first chips of the cascade to land.
    const firstChips = steps.findIndex((x) => x.step.kind === "sfx" && x.step.name === "chips");
    const before = steps.slice(0, firstChips).reduce((a, x) => a + (x.step.kind === "wait" ? x.step.ms : 0), 0);
    expect(before).toBe(landMs(ACTION_MOTION.cascade));
  });

  it("a split cracks the pot into one pile per winner before it pours, and lights both hands", () => {
    const a = reveal(1, "Straight", ["Tc", "Jd", "9h", "Kd", "Qs"]);
    const b = reveal(2, "Straight", ["Th", "Jc", "9h", "Kd", "Qs"]);
    const { st, ms, steps } = play(
      { type: "award", pot: 0, amount: 301, winners: [{ seat: 1, amount: 151 }, { seat: 2, amount: 150 }], handName: "Straight" },
      base(301),
      view([a, b]),
    );
    const cracked = steps.find((x) => x.st.crack !== null)!;
    expect(cracked.st.crack).toMatchObject({ seats: [1, 2], amounts: [151, 150] });
    expect(cracked.st.pot).toBe(301); // still in the middle while it cracks
    expect(st.crack).toBeNull();
    expect(new Set(st.highlight)).toEqual(new Set([...a.cards, ...b.cards]));
    expect(st.focus).toBeNull(); // no single seat to cut to
    expect(ms).toBe(T.splitCrack + T.award);
    expect(st.seats[1].stack + st.seats[2].stack).toBe(1301);
  });

  it("a pot won by folds pours without a crack, a cut or a glow", () => {
    const { st, ms } = play({ type: "award", pot: 0, amount: 60, winners: [{ seat: 0, amount: 60 }], handName: null }, base(60), view([]));
    expect(st.focus).toBeNull();
    expect(st.highlight).toEqual([]);
    expect(ms).toBe(T.award);
  });
});
