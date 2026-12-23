// The director script, checked against a real server Room. Plays many random hands (folds,
// raises, all-ins), feeds every batch one player receives through the script, and checks that the
// animated stage lands exactly where the server says: same stacks, bets and pot. This is the guard
// for "the pot shows the exact chips" and for edits to the animation breaking the game.
import { describe, expect, it } from "vitest";
import { showMs, type RoomEvent, type RoomView, type ServerMsg } from "@poker/protocol";
import { harness } from "../../server/test/harness";
import { script } from "../src/director/script";
import { stageFromView } from "../src/director/sync";
import { handTier } from "../src/director/handTier";
import { emptySeat, MAX_SEATS, type Stage } from "../src/state/stage";

const freshStage = (): Stage => ({
  handNo: 0,
  button: null,
  board: [],
  pot: 0,
  seats: Array.from({ length: MAX_SEATS }, (_, i) => emptySeat(i)),
  highlight: [],
  banner: null,
  potKick: 0,
  award: null,
  focus: null,
  stamp: null,
  flopPile: false,
  squeeze: null,
  crack: null,
});

function playBatch(stage: Stage, view: RoomView, events: RoomEvent[]) {
  let st = stage;
  let id = 0;
  for (const ev of events) {
    for (const step of script(ev, view, { get: () => st, now: 0, nextId: () => ++id })) {
      if (step.kind === "set") st = { ...st, ...step.fn(st) };
    }
  }
  return st;
}

const chipsOnTable = (st: Stage) => st.pot + st.seats.reduce((a, s) => a + s.stack + s.bet, 0);

function randomTable(players: number, hands: number, seed: number) {
  const h = harness();
  let r = seed;
  const rnd = () => ((r = (r * 48271) % 2147483647) / 2147483647);
  const conns: Record<number, string> = {};
  for (let i = 0; i < players; i++) {
    const c = `c${i}`;
    h.join(c, `P${i}`);
    h.send(c, { t: "sit", seat: i * 2, buyIn: 1000 });
    conns[i * 2] = c;
  }
  h.send("c0", { t: "host", op: "start" });
  h.advance(1000);
  for (let i = 0; i < hands * 60; i++) {
    const v = h.view("c0");
    if (v.handNo > hands) break;
    if (!v.hand || v.hand.complete || v.hand.toAct === null) {
      // Busted players rebuy so the table keeps going; then wait for the next hand.
      for (const [seat, c] of Object.entries(conns)) {
        const me = h.view(c).members.find((m) => m.seat === Number(seat));
        if (me && me.stack === 0) h.send(c, { t: "rebuy", amount: 1000 });
      }
      h.advance(6000);
      continue;
    }
    const conn = conns[v.hand.toAct];
    const legal = h.view(conn).hand!.legal!;
    const x = rnd();
    let action: object;
    if (x < 0.15 && legal.canFold && !legal.canCheck) action = { type: "fold" };
    else if (x < 0.25 && legal.canRaise) action = { type: "raise", to: legal.maxTo };
    else if (x < 0.45 && legal.canRaise) action = { type: "raise", to: Math.min(legal.maxTo, legal.minTo + Math.floor(rnd() * 3) * 10) };
    else action = legal.canCheck ? { type: "check" } : { type: "call" };
    h.send(conn, { t: "act", handNo: v.handNo, action });
  }
  return (h.inbox.get("c0") ?? []).filter((m): m is Extract<ServerMsg, { t: "state" }> => m.t === "state");
}

describe("director script matches the server", () => {
  for (const [players, seed] of [
    [2, 7],
    [3, 11],
    [6, 23],
    [9, 41],
  ] as const) {
    it(`${players} players, random play: stage lands on the server's numbers after every batch`, () => {
      const batches = randomTable(players, 25, seed);
      expect(batches.length).toBeGreaterThan(20);
      let stage = freshStage();
      let checked = 0;
      for (const b of batches) {
        const played = playBatch(stage, b.view, b.events);
        const synced = { ...played, ...stageFromView(played, b.view) };
        // Only compare when the batch belongs to the hand the stage is showing.
        if (b.events.length && played.handNo === b.view.handNo && b.view.hand) {
          checked++;
          expect(played.pot + played.seats.reduce((a, s) => a + s.bet, 0)).toBe(synced.pot + synced.seats.reduce((a, s) => a + s.bet, 0));
          for (let i = 0; i < MAX_SEATS; i++) {
            if (!synced.seats[i].inHand) continue;
            expect({ seat: i, stack: played.seats[i].stack }).toEqual({ seat: i, stack: synced.seats[i].stack });
          }
          expect(played.board).toEqual(synced.board);
          expect(chipsOnTable(played)).toBe(chipsOnTable(synced));
        }
        stage = synced;
      }
      expect(checked).toBeGreaterThan(20);
    });
  }
});

describe("showMs (the server's budget for the client's show)", () => {
  it("is never shorter than the director's real pauses, for every batch", () => {
    for (const [players, seed] of [[2, 5], [4, 13], [9, 29]] as const) {
      let stage = freshStage();
      for (const b of randomTable(players, 15, seed)) {
        let st = stage;
        let waited = 0;
        let id = 0;
        for (const ev of b.events)
          for (const step of script(ev, b.view, { get: () => st, now: 0, nextId: () => ++id })) {
            if (step.kind === "set") st = { ...st, ...step.fn(st) };
            if (step.kind === "wait") waited += step.ms;
          }
        expect(showMs(b.events), b.events.map((e) => e.type).join(",")).toBeGreaterThanOrEqual(waited);
        stage = { ...st, ...stageFromView(st, b.view) };
      }
    }
  });
});

describe("handTier", () => {
  it("ranks hand names, longest name first", () => {
    expect(handTier(null)).toBe(0);
    expect(handTier("High Card, Ace")).toBe(0);
    expect(handTier("Pair of Eights")).toBe(1);
    expect(handTier("Straight, Nine high")).toBe(4);
    expect(handTier("Straight Flush, Nine high")).toBe(8);
    expect(handTier("Royal Flush")).toBe(9);
  });
});
