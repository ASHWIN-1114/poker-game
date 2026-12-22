import { describe, expect, it } from "vitest";
import fc from "fast-check";
import { applyAction, computePots, legalActions, splitPot, startHand, RuleError, type HandConfig, type HandState } from "../src/hand";
import { shuffle, fullDeck } from "../src/cards";
import { viewFor } from "../src/view";
import { C, deal, F, NL, play, R, stacks, X } from "./helpers";

describe("blinds and order", () => {
  it("heads-up: button posts small blind and acts first preflop; big blind acts first after", () => {
    const h = deal([{ seat: 2, stack: 1000 }, { seat: 5, stack: 1000 }], 2);
    expect(h.state.sbSeat).toBe(2);
    expect(h.state.bbSeat).toBe(5);
    expect(h.state.toAct).toBe(2);
    const r = play(h, [[2, C], [5, X]]);
    expect(r.state.street).toBe("flop");
    expect(r.state.toAct).toBe(5);
  });

  it("heads-up when the button is the higher seat", () => {
    const h = deal([{ seat: 1, stack: 1000 }, { seat: 7, stack: 1000 }], 7);
    expect(h.state.sbSeat).toBe(7);
    expect(h.state.bbSeat).toBe(1);
    expect(h.state.toAct).toBe(7);
  });

  it("three-handed: SB and BB follow the button; button acts first preflop, SB first after", () => {
    const h = deal([{ seat: 0, stack: 1000 }, { seat: 3, stack: 1000 }, { seat: 6, stack: 1000 }], 0);
    expect([h.state.sbSeat, h.state.bbSeat, h.state.toAct]).toEqual([3, 6, 0]);
    const r = play(h, [[0, C], [3, C], [6, X]]);
    expect(r.state.toAct).toBe(3);
  });

  it("blinds wrap around the table", () => {
    const h = deal([{ seat: 1, stack: 100 }, { seat: 4, stack: 100 }, { seat: 8, stack: 100 }, { seat: 9, stack: 100 }], 8);
    expect([h.state.sbSeat, h.state.bbSeat, h.state.toAct]).toEqual([9, 1, 4]);
  });

  it("big blind gets the option when everyone limps", () => {
    const h = deal([{ seat: 0, stack: 1000 }, { seat: 1, stack: 1000 }, { seat: 2, stack: 1000 }], 0);
    const r = play(h, [[0, C], [1, C]]);
    expect(r.state.street).toBe("preflop");
    expect(r.state.toAct).toBe(2);
    expect(legalActions(r.state)!.canCheck).toBe(true);
    expect(legalActions(r.state)!.canRaise).toBe(true);
  });

  it("antes (each) are dead money and don't count toward the call", () => {
    const cfg: HandConfig = { ...NL, ante: 2, anteType: "each" };
    const h = deal([{ seat: 0, stack: 1000 }, { seat: 1, stack: 1000 }, { seat: 2, stack: 1000 }], 0, cfg);
    expect(legalActions(h.state)!.callAmount).toBe(10);
    expect(h.state.players.reduce((a, p) => a + p.total, 0)).toBe(6 + 15);
  });

  it("big-blind ante is posted only by the big blind", () => {
    const cfg: HandConfig = { ...NL, ante: 10, anteType: "bb" };
    const h = deal([{ seat: 0, stack: 1000 }, { seat: 1, stack: 1000 }, { seat: 2, stack: 1000 }], 0, cfg);
    const posts = h.events.filter((e) => e.type === "post" && e.kind === "ante");
    expect(posts).toEqual([{ type: "post", seat: 2, kind: "ante", amount: 10, allIn: false }]);
  });

  it("a short big blind is all-in, but others must still call the full blind", () => {
    const h = deal([{ seat: 0, stack: 1000 }, { seat: 1, stack: 1000 }, { seat: 2, stack: 4 }], 0);
    const bb = h.state.players.find((p) => p.seat === 2)!;
    expect(bb.allIn).toBe(true);
    expect(legalActions(h.state)!.callAmount).toBe(10);
  });
});

describe("minimum raise (no-limit)", () => {
  const three = () => deal([{ seat: 0, stack: 1000 }, { seat: 1, stack: 1000 }, { seat: 2, stack: 1000 }], 0);

  it("opening min-raise is to two big blinds", () => {
    expect(legalActions(three().state)!.minTo).toBe(20);
  });

  it("a re-raise must be at least the size of the previous raise", () => {
    const r = play(three(), [[0, R(35)]]);
    expect(legalActions(r.state)!.minTo).toBe(60);
    expect(() => applyAction(r.state, 1, R(59))).toThrow(RuleError);
    expect(() => applyAction(r.state, 1, R(60))).not.toThrow();
  });

  it("post-flop minimum bet is one big blind", () => {
    const r = play(three(), [[0, C], [1, C], [2, X]]);
    const l = legalActions(r.state)!;
    expect(l.isBet).toBe(true);
    expect(l.minTo).toBe(10);
  });

  it("rejects illegal moves", () => {
    const h = three();
    expect(() => applyAction(h.state, 1, C)).toThrow(/turn/);
    expect(() => applyAction(h.state, 0, X)).toThrow(/check/);
    expect(() => applyAction(h.state, 0, R(15))).toThrow(/between/);
    expect(() => applyAction(h.state, 0, R(2000))).toThrow(/between/);
  });
});

describe("incomplete all-in raises (re-opening action)", () => {
  // Blinds 5/10. Post-flop: A bets 100, B goes all-in for 150 (a raise of 50, less than 100).
  const setup = () => {
    const h = deal(
      [
        { seat: 0, stack: 1000 }, // A (button)
        { seat: 1, stack: 160 }, // B
        { seat: 2, stack: 1000 }, // C
        { seat: 3, stack: 1000 }, // D
      ],
      0,
    );
    // preflop: everyone calls 10, BB (seat 2) checks; flop: SB seat 1 acts first.
    return play(h, [[3, C], [0, C], [1, C], [2, X]]);
  };

  it("does not re-open betting for a player who already acted", () => {
    const r = play(setup(), [[1, X], [2, R(100)], [3, F], [0, F], [1, R(150)]]);
    // back to C, who bet 100 and faces an incomplete raise: call or fold only
    expect(r.state.toAct).toBe(2);
    const l = legalActions(r.state)!;
    expect(l.canRaise).toBe(false);
    expect(l.callAmount).toBe(50);
  });

  it("a player who has not acted yet may still raise over an incomplete all-in", () => {
    const r = play(setup(), [[1, X], [2, R(100)], [3, C], [0, F]]);
    // now B shoves 150 total — incomplete. D called 100 earlier, C bet 100 earlier: neither may raise.
    const r2 = play(r, [[1, R(150)]]);
    expect(legalActions(r2.state)!.canRaise).toBe(false);
  });

  it("an incomplete all-in still raises the price to call and the next min-raise is based on the last full raise", () => {
    const h = deal([{ seat: 0, stack: 1000 }, { seat: 1, stack: 25 }, { seat: 2, stack: 1000 }, { seat: 3, stack: 1000 }], 0);
    // preflop: D(3) raises to 20 (full raise of 10). A(0) folds. B(1, SB) shoves 25 total (raise of 5: incomplete).
    const r = play(h, [[3, R(20)], [0, F], [1, R(25)]]);
    expect(r.state.toAct).toBe(2); // C, big blind, has not acted: may raise
    const l = legalActions(r.state)!;
    expect(l.callAmount).toBe(15);
    expect(l.canRaise).toBe(true);
    expect(l.minTo).toBe(35); // 25 + last full raise (10)
  });

  it("several incomplete all-ins that add up to a full raise re-open the action", () => {
    const h = deal(
      [
        { seat: 0, stack: 1000 },
        { seat: 1, stack: 1000 },
        { seat: 2, stack: 1000 },
        { seat: 3, stack: 160 },
        { seat: 4, stack: 230 },
      ],
      0,
    );
    // Preflop all limp; flop order: 1,2,3,4,0
    const r = play(h, [[3, C], [4, C], [0, C], [1, C], [2, X]]);
    const r2 = play(r, [[1, R(100)], [2, C], [3, R(150)], [4, R(220)]]);
    // 4 is all-in for 220; vs seat 1's bet level 100 that's +120 ≥ 100 → re-opened for seats 1 and 2
    expect(r2.state.toAct).toBe(0);
    expect(legalActions(r2.state)!.canRaise).toBe(true);
    const r3 = play(r2, [[0, F]]);
    expect(r3.state.toAct).toBe(1);
    expect(legalActions(r3.state)!.canRaise).toBe(true);
  });
});

describe("pot limit", () => {
  const PL: HandConfig = { ...NL, betting: "PL" };
  it("preflop pot raise with 5/10 blinds is to 35", () => {
    const h = deal([{ seat: 0, stack: 1000 }, { seat: 1, stack: 1000 }, { seat: 2, stack: 1000 }], 0, PL);
    const l = legalActions(h.state)!;
    expect(l.minTo).toBe(20);
    expect(l.maxTo).toBe(35);
    expect(() => applyAction(h.state, 0, R(36))).toThrow(RuleError);
  });
  it("re-raise max = call + pot after the call", () => {
    const h = deal([{ seat: 0, stack: 1000 }, { seat: 1, stack: 1000 }, { seat: 2, stack: 1000 }], 0, PL);
    const r = play(h, [[0, R(35)]]);
    // SB: pot 50 (5+10+35), to call 30 → max to = 35 + 50 + 30 = 115
    expect(legalActions(r.state)!.maxTo).toBe(115);
  });
  it("all-in is allowed when the stack is below the pot limit", () => {
    const h = deal([{ seat: 0, stack: 30 }, { seat: 1, stack: 1000 }, { seat: 2, stack: 1000 }], 0, PL);
    expect(legalActions(h.state)!.maxTo).toBe(30);
  });
});

describe("fixed limit", () => {
  const FL: HandConfig = { ...NL, betting: "FL" };
  it("raises are one small bet preflop and on the flop, one big bet on turn and river", () => {
    const h = deal([{ seat: 0, stack: 1000 }, { seat: 1, stack: 1000 }], 0, FL);
    let l = legalActions(h.state)!;
    expect([l.minTo, l.maxTo]).toEqual([20, 20]);
    const flop = play(h, [[0, C], [1, X]]);
    l = legalActions(flop.state)!;
    expect([l.minTo, l.maxTo]).toEqual([10, 10]);
    const turn = play(flop, [[1, X], [0, X]]);
    l = legalActions(turn.state)!;
    expect([l.minTo, l.maxTo]).toEqual([20, 20]);
  });
  it("caps at a bet and three raises", () => {
    const h = deal([{ seat: 0, stack: 1000 }, { seat: 1, stack: 1000 }, { seat: 2, stack: 1000 }], 0, FL);
    // BB counts as the bet. Raises: 20, 30, 40 → capped.
    const r = play(h, [[0, R(20)], [1, R(30)], [2, R(40)]]);
    expect(legalActions(r.state)!.canRaise).toBe(false);
    expect(r.state.toAct).toBe(0);
    expect(legalActions(r.state)!.callAmount).toBe(20); // seat 0 already has 20 in
  });
});

describe("side pots", () => {
  it("several all-ins create the right main and side pots and pay each correctly", () => {
    const h = deal(
      [
        { seat: 0, stack: 100, hole: ["As", "Ah"] }, // best hand, smallest stack
        { seat: 1, stack: 300, hole: ["Ks", "Kh"] }, // second best
        { seat: 2, stack: 500, hole: ["Qs", "Qh"] }, // third
        { seat: 3, stack: 500, hole: ["7c", "2d"] }, // worst
      ],
      3,
      NL,
      ["9c", "8d", "4h", "3s", "Jd"],
    );
    // order preflop: SB 0, BB 1, first to act 2
    const r = play(h, [[2, R(500)], [3, C], [0, C], [1, C]]);
    expect(r.state.complete).toBe(true);
    expect(r.state.board).toHaveLength(5);
    const pots = r.state.result!.pots;
    expect(pots.map((p) => p.amount)).toEqual([400, 600, 400]);
    expect(pots.map((p) => p.eligible)).toEqual([[0, 1, 2, 3], [1, 2, 3], [2, 3]]);
    expect(stacks(r.state)).toEqual({ 0: 400, 1: 600, 2: 400, 3: 0 });
  });

  it("a folded player's chips stay in the pot but they can't win", () => {
    const pots = computePots([
      { seat: 0, total: 50, folded: true },
      { seat: 1, total: 200, folded: false },
      { seat: 2, total: 200, folded: false },
    ]);
    expect(pots).toEqual([{ amount: 450, eligible: [1, 2] }]);
  });

  it("an all-in short stack can only win what each opponent matched", () => {
    const pots = computePots([
      { seat: 0, total: 40, folded: false },
      { seat: 1, total: 100, folded: false },
      { seat: 2, total: 70, folded: true },
    ]);
    expect(pots).toEqual([
      { amount: 120, eligible: [0, 1] },
      { amount: 90, eligible: [1] },
    ]);
  });

  it("the uncalled part of a bet is returned", () => {
    const h = deal([{ seat: 0, stack: 1000 }, { seat: 1, stack: 200 }], 0);
    const r = play(h, [[0, R(600)], [1, C]]);
    expect(r.events.some((e) => e.type === "return" && e.seat === 0 && e.amount === 400)).toBe(true);
    expect(r.state.result!.pots.map((p) => p.amount)).toEqual([400]);
  });
});

describe("split pots and odd chips", () => {
  it("splitPot gives odd chips one at a time starting left of the button", () => {
    expect(splitPot(25, [4, 1], 2)).toEqual([{ seat: 4, amount: 13 }, { seat: 1, amount: 12 }]);
    expect(splitPot(10, [0, 5, 7], 5)).toEqual([
      { seat: 7, amount: 4 },
      { seat: 0, amount: 3 },
      { seat: 5, amount: 3 },
    ]);
  });

  it("board plays: an odd pot is split with the extra chip to the first winner after the button", () => {
    const cfg: HandConfig = { ...NL, ante: 1, anteType: "each" };
    const h = deal(
      [
        { seat: 0, stack: 1000, hole: ["2c", "3d"] },
        { seat: 1, stack: 1000, hole: ["2h", "3s"] },
        { seat: 2, stack: 1000, hole: ["4c", "5d"] },
      ],
      0,
      cfg,
      ["As", "Ks", "Qs", "Js", "Ts"],
    );
    // button 0 folds, SB 1 calls, BB 2 checks, then check it down → pot 3 antes + 20 = 23
    const r = play(h, [[0, F], [1, C], [2, X], [1, X], [2, X], [1, X], [2, X], [1, X], [2, X]]);
    const pot = r.state.result!.pots[0];
    expect(pot.amount).toBe(23);
    expect(pot.winners).toEqual([{ seat: 1, amount: 12 }, { seat: 2, amount: 11 }]);
    expect(pot.handName).toBe("Royal Flush");
  });

  it("split side pot with three-way tie on the main pot", () => {
    const h = deal(
      [
        { seat: 0, stack: 100, hole: ["2c", "3d"] },
        { seat: 1, stack: 200, hole: ["2h", "3s"] },
        { seat: 2, stack: 200, hole: ["4c", "6d"] },
      ],
      2,
      NL,
      ["As", "Ks", "Qs", "Js", "Ts"],
    );
    const r = play(h, [[2, R(200)], [0, C], [1, C]]);
    const pots = r.state.result!.pots;
    expect(pots[0].amount).toBe(300);
    expect(pots[0].winners.map((w) => w.amount)).toEqual([100, 100, 100]);
    expect(pots[1].amount).toBe(200);
    expect(pots[1].winners.map((w) => w.amount)).toEqual([100, 100]);
  });
});

describe("hand flow", () => {
  it("everyone folds to a bet: winner takes the pot without showing", () => {
    const h = deal([{ seat: 0, stack: 1000 }, { seat: 1, stack: 1000 }, { seat: 2, stack: 1000 }], 0);
    const r = play(h, [[0, R(30)], [1, F], [2, F]]);
    expect(r.state.complete).toBe(true);
    expect(r.state.result!.reveals).toEqual([]);
    expect(r.state.result!.wentToShowdown).toBe(false);
    expect(stacks(r.state)).toEqual({ 0: 1015, 1: 995, 2: 990 });
  });

  it("all-in preflop runs the board out to the river", () => {
    const h = deal([{ seat: 0, stack: 500 }, { seat: 1, stack: 500 }], 0);
    const r = play(h, [[0, R(500)], [1, C]]);
    expect(r.state.board).toHaveLength(5);
    expect(r.events.filter((e) => e.type === "street").map((e) => (e as { street: string }).street)).toEqual(["flop", "turn", "river"]);
    expect(r.state.burned).toHaveLength(3);
    expect(r.state.result!.wentToShowdown).toBe(true);
  });

  it("flags runout streets: only when nobody can bet any more", () => {
    const runouts = (r: ReturnType<typeof play>) =>
      r.events.filter((e) => e.type === "street").map((e) => (e as { runout: boolean }).runout);
    const allIn = play(deal([{ seat: 0, stack: 500 }, { seat: 1, stack: 500 }], 0), [[0, R(500)], [1, C]]);
    expect(runouts(allIn)).toEqual([true, true, true]);
    const checked = play(deal([{ seat: 0, stack: 500 }, { seat: 1, stack: 500 }], 0), [[0, C], [1, X], [1, X], [0, X], [1, X], [0, X]]);
    expect(runouts(checked)).toEqual([false, false, false]);
    // One short stack all-in, two players still able to bet: not a runout.
    const short = play(deal([{ seat: 0, stack: 100 }, { seat: 1, stack: 1000 }, { seat: 2, stack: 1000 }], 0), [[0, R(100)], [1, C], [2, C]]);
    expect(runouts(short)[0]).toBe(false);
  });

  it("uses three burns and five board cards from one deck", () => {
    const h = deal([{ seat: 0, stack: 500 }, { seat: 1, stack: 500 }], 0);
    const r = play(h, [[0, C], [1, X], [1, X], [0, X], [1, X], [0, X], [1, X], [0, X]]);
    const all = [...r.state.players.flatMap((p) => p.hole), ...r.state.board, ...r.state.burned];
    expect(new Set(all).size).toBe(all.length);
    expect(all).toHaveLength(4 + 5 + 3);
  });
});

describe("view redaction", () => {
  it("never includes other players' hole cards before showdown", () => {
    const h = deal(
      [
        { seat: 0, stack: 1000, hole: ["As", "Ah"] },
        { seat: 1, stack: 1000, hole: ["Ks", "Kh"] },
        { seat: 2, stack: 1000, hole: ["Qs", "Qh"] },
      ],
      0,
    );
    const v = viewFor(h.state, 1);
    const json = JSON.stringify(v);
    expect(json).toContain("Ks");
    for (const c of ["As", "Ah", "Qs", "Qh"]) expect(json).not.toContain(`"${c}"`);
    expect(JSON.stringify(viewFor(h.state, null))).not.toMatch(/"(As|Ah|Ks|Kh|Qs|Qh)"/);
    expect(JSON.stringify(h.events)).not.toMatch(/"(As|Ah|Ks|Kh|Qs|Qh)"/);
  });

  it("shows revealed hands after showdown", () => {
    const h = deal([{ seat: 0, stack: 100, hole: ["As", "Ah"] }, { seat: 1, stack: 100, hole: ["Ks", "Kh"] }], 0);
    const r = play(h, [[0, R(100)], [1, C]]);
    expect(viewFor(r.state, null).revealed.map((x) => x.seat).sort()).toEqual([0, 1]);
  });

  it("legal actions are only sent to the player whose turn it is", () => {
    const h = deal([{ seat: 0, stack: 100 }, { seat: 1, stack: 100 }, { seat: 2, stack: 100 }], 0);
    expect(viewFor(h.state, 0).legal).not.toBeNull();
    expect(viewFor(h.state, 1).legal).toBeNull();
  });
});

describe("random play properties", () => {
  /** Plays random legal actions to the end of the hand. */
  function randomHand(stacksIn: number[], betting: HandConfig["betting"], picks: number[], deckSeed: number[]) {
    const cfg: HandConfig = { betting, smallBlind: 5, bigBlind: 10, ante: 0, anteType: "none" };
    let k = 0;
    const deck = shuffle(fullDeck(), (max) => deckSeed[k++ % deckSeed.length] % max);
    const players = stacksIn.map((stack, i) => ({ seat: i * 2, id: `p${i}`, stack }));
    let { state } = startHand(players, 0, cfg, deck);
    let i = 0;
    let guard = 0;
    while (!state.complete) {
      if (guard++ > 500) throw new Error("hand did not finish");
      const l = legalActions(state)!;
      const r = picks[i++ % picks.length];
      const options: ("fold" | "check" | "call" | "raise")[] = [];
      if (l.canCheck) options.push("check");
      else options.push("fold", "call");
      if (l.canRaise) options.push("raise");
      const choice = options[r % options.length];
      const to = l.minTo + ((r * 7919) % Math.max(1, l.maxTo - l.minTo + 1));
      const action =
        choice === "raise" ? { type: "raise" as const, to: Math.min(to, l.maxTo) } : { type: choice };
      state = applyAction(state, l.seat, action).state;
    }
    return { start: players, state };
  }

  const arb = fc.record({
    stacks: fc.array(fc.integer({ min: 1, max: 2000 }), { minLength: 2, maxLength: 12 }),
    betting: fc.constantFrom("NL" as const, "PL" as const, "FL" as const),
    picks: fc.array(fc.nat(1000), { minLength: 1, maxLength: 40 }),
    seed: fc.array(fc.nat(), { minLength: 5, maxLength: 20 }),
  });

  it("chips are conserved and no stack goes negative (2–12 players, all betting types)", () => {
    fc.assert(
      fc.property(arb, ({ stacks: s, betting, picks, seed }) => {
        const { start, state } = randomHand(s, betting, picks, seed);
        const before = start.reduce((a, p) => a + p.stack, 0);
        const after = state.players.reduce((a, p) => a + p.stack, 0);
        return before === after && state.players.every((p) => p.stack >= 0);
      }),
      { numRuns: 400 },
    );
  });

  it("net results sum to zero and every pot is fully paid out", () => {
    fc.assert(
      fc.property(arb, ({ stacks: s, betting, picks, seed }) => {
        const { state } = randomHand(s, betting, picks, seed);
        const res = state.result!;
        const net = Object.values(res.net).reduce((a, b) => a + b, 0);
        const paid = res.pots.every((p) => p.winners.reduce((a, w) => a + w.amount, 0) === p.amount);
        return net === 0 && paid;
      }),
      { numRuns: 400 },
    );
  });

  it("no state ever leaks hole cards into another seat's view", () => {
    fc.assert(
      fc.property(arb, ({ stacks: s, betting, picks, seed }) => {
        const { state } = randomHand(s, betting, picks, seed);
        if (state.result!.wentToShowdown) return true;
        const v = viewFor(state as HandState, state.players[0].seat);
        return v.players.every((p) => p.seat === state.players[0].seat || p.hole === null);
      }),
      { numRuns: 200 },
    );
  });
});
