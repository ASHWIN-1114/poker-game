import { describe, expect, it } from "vitest";
import { PRESETS, randomAvatar } from "@poker/protocol";
import { HOST_HANDOVER_MS, settle } from "../src/room";
import { harness, playOut } from "./harness";

describe("joining and hosting", () => {
  it("first joiner is host; names are made unique", () => {
    const h = harness();
    const a = h.join("a", "Sam");
    h.join("b", "sam");
    const v = h.view("b");
    expect(v.members.find((m) => m.id === a.you)!.isHost).toBe(true);
    expect(v.members.map((m) => m.name).sort()).toEqual(["Sam", "sam 2"]);
  });

  it("two players cannot have the exact same look", () => {
    const h = harness();
    h.join("a", "A", PRESETS[0].avatar);
    h.room.connect("b");
    h.send("b", { t: "join", name: "B", avatar: PRESETS[0].avatar });
    expect(h.errors("b")[0]).toMatch(/exact look/);
  });

  it("only the host can change settings", () => {
    const h = harness();
    h.join("a", "Host");
    h.join("b", "Guest");
    h.send("b", { t: "settings", patch: { bigBlind: 50 } });
    expect(h.errors("b")).toContain("Only the host can do that");
    h.send("a", { t: "settings", patch: { smallBlind: 25, bigBlind: 50 } });
    expect(h.view("a").settings.bigBlind).toBe(50);
  });

  it("rejects invalid settings", () => {
    const h = harness();
    h.join("a", "Host");
    h.send("a", { t: "settings", patch: { smallBlind: 50, bigBlind: 10 } });
    expect(h.errors("a")[0]).toMatch(/Big blind/);
    h.send("a", { t: "settings", patch: { maxSeats: 99 } });
    expect(h.errors("a").length).toBe(2);
  });

  it("rejects malformed messages", () => {
    const h = harness();
    h.room.connect("x");
    h.room.handle("x", "not json");
    h.send("x", { t: "act", handNo: 1, action: { type: "raise", to: -5 } });
    expect(h.errors("x")).toEqual(["Bad message", "Bad message"]);
  });

  it("a locked room only lets known players back in", () => {
    const h = harness();
    const a = h.join("a", "Host");
    h.send("a", { t: "settings", patch: { locked: true } });
    h.room.connect("z");
    h.send("z", { t: "join", name: "Stranger", avatar: randomAvatar() });
    expect(h.errors("z")[0]).toMatch(/locked/);
    h.room.connect("a2");
    h.send("a2", { t: "join", token: a.token, name: "Host", avatar: randomAvatar() });
    expect(h.errors("a2")).toEqual([]);
  });
});

describe("a hand over the wire", () => {
  function table(n = 3) {
    const h = harness();
    const conns: Record<number, string> = {};
    for (let i = 0; i < n; i++) {
      const c = `c${i}`;
      h.join(c, `P${i}`);
      h.send(c, { t: "sit", seat: i * 2, buyIn: 1000 });
      conns[i * 2] = c;
    }
    h.send("c0", { t: "host", op: "start" });
    h.advance(1000);
    return { h, conns };
  }

  it("starts when the host presses start and deals each player only their own cards", () => {
    const { h } = table(3);
    const v0 = h.view("c0");
    expect(v0.status).toBe("playing");
    expect(v0.handNo).toBe(1);
    const mine = v0.hand!.players.find((p) => p.seat === 0)!;
    expect(mine.hole).toHaveLength(2);
    expect(v0.hand!.players.filter((p) => p.seat !== 0).every((p) => p.hole === null)).toBe(true);
    // Nothing anyone else received contains seat 0's cards
    for (const c of ["c1", "c2"]) {
      const json = JSON.stringify(h.inbox.get(c));
      for (const card of mine.hole!) expect(json).not.toContain(`"${card}"`);
    }
  });

  it("plays a full hand and starts the next after the delay", () => {
    const { h, conns } = table(3);
    playOut(h, conns);
    const v = h.view("c0");
    expect(v.hand!.complete).toBe(true);
    const total = v.members.reduce((a, m) => a + m.stack, 0);
    expect(total).toBe(3000);
    h.advance(10_000);
    expect(h.view("c0").handNo).toBe(2);
    expect(h.view("c0").hand!.button).not.toBe(v.hand!.button);
  });

  it("acting out of turn is rejected", () => {
    const { h } = table(3);
    const v = h.view("c0");
    const wrong = Object.entries({ 0: "c0", 2: "c1", 4: "c2" }).find(([seat]) => Number(seat) !== v.hand!.toAct)![1];
    h.send(wrong, { t: "act", handNo: v.handNo, action: { type: "fold" } });
    expect(h.errors(wrong)).toContain("Not your turn");
  });

  it("the turn timer auto-checks or folds, and repeat timeouts sit a player out", () => {
    const { h } = table(3);
    h.send("c0", { t: "settings", patch: { timeBank: 0, sitOutAfterTimeouts: 1 } });
    const before = h.view("c0").hand!.toAct!;
    h.advance(31_000);
    const v = h.view("c0");
    const p = v.hand!.players.find((x) => x.seat === before)!;
    expect(p.folded).toBe(true); // facing the big blind, so it folds
    expect(v.members.find((m) => m.seat === before)!.sittingOut).toBe(true);
  });

  it("by default there is no time bank: the ring running out checks or folds at once", () => {
    const { h } = table(3);
    expect(h.view("c0").settings.timeBank).toBe(0);
    const before = h.view("c0").hand!.toAct!;
    h.advance(31_000);
    const v = h.view("c0");
    expect(v.hand!.players.find((x) => x.seat === before)!.folded).toBe(true);
    expect(v.turn?.seat).not.toBe(before);
  });

  it("uses the time bank before auto-acting, once the host turns one on", () => {
    const { h } = table(3);
    h.send("c0", { t: "settings", patch: { timeBank: 60 } });
    const seat = h.view("c0").hand!.toAct!;
    h.advance(31_000);
    const v = h.view("c0");
    expect(v.turn!.seat).toBe(seat);
    expect(v.turn!.usingTimeBank).toBe(true);
  });

  it("a player who disconnects can reconnect to the same seat with their token", () => {
    const h = harness();
    const a = h.join("a", "Alice");
    h.send("a", { t: "sit", seat: 3, buyIn: 800 });
    h.join("b", "Bob");
    h.send("b", { t: "sit", seat: 5, buyIn: 800 });
    h.send("a", { t: "host", op: "start" });
    h.advance(1000);
    h.room.disconnect("a");
    expect(h.view("b").members.find((m) => m.id === a.you)!.connected).toBe(false);
    h.room.connect("a-again");
    h.send("a-again", { t: "join", token: a.token, name: "whatever", avatar: randomAvatar() });
    const v = h.view("a-again");
    expect(v.you).toBe(a.you);
    expect(v.members.find((m) => m.id === a.you)!.seat).toBe(3);
    expect(v.hand!.players.find((p) => p.seat === 3)!.hole).toHaveLength(2);
  });

  it("a host gone for good hands the room to a connected player, seated first", () => {
    const h = harness();
    const a = h.join("a", "Alice");
    const b = h.join("b", "Bob");
    const c = h.join("c", "Cy");
    h.send("c", { t: "sit", seat: 2, buyIn: 800 });
    h.room.disconnect("a");
    expect(h.room.nextAlarm()).toBe(h.now + HOST_HANDOVER_MS);
    h.advance(HOST_HANDOVER_MS - 1);
    expect(h.view("b").members.find((m) => m.isHost)!.id).toBe(a.you);
    h.advance(1);
    expect(h.view("b").members.find((m) => m.isHost)!.id).not.toBe(b.you);
    expect(h.view("c").members.find((m) => m.isHost)!.name).toBe("Cy");
    // The old host coming back is a normal player now; the new host can hand it back.
    h.room.connect("a2");
    h.send("a2", { t: "join", token: a.token, name: "Alice", avatar: randomAvatar() });
    expect(h.view("a2").members.find((m) => m.id === a.you)!.isHost).toBe(false);
  });

  it("a host who comes back in time stays host; an empty room waits for someone to hand over to", () => {
    const h = harness();
    const a = h.join("a", "Alice");
    h.room.disconnect("a");
    expect(h.room.nextAlarm()).toBeNull(); // nobody else here: nothing to schedule
    h.advance(HOST_HANDOVER_MS * 2);
    h.join("b", "Bob");
    expect(h.room.nextAlarm()).toBe(h.now - HOST_HANDOVER_MS); // overdue: the next alarm hands over
    h.room.connect("a2");
    h.send("a2", { t: "join", token: a.token, name: "Alice", avatar: randomAvatar() });
    h.advance(10);
    expect(h.view("b").members.find((m) => m.isHost)!.id).toBe(a.you);
  });

  it("a paused room still hands over its host", () => {
    const h = harness();
    h.join("a", "Alice");
    h.send("a", { t: "sit", seat: 0, buyIn: 800 });
    h.join("b", "Bob");
    h.send("b", { t: "sit", seat: 1, buyIn: 800 });
    h.send("a", { t: "host", op: "start" });
    h.advance(1000);
    h.send("a", { t: "host", op: "pause" });
    h.room.disconnect("a");
    h.advance(HOST_HANDOVER_MS);
    expect(h.view("b").members.find((m) => m.isHost)!.name).toBe("Bob");
    h.send("b", { t: "host", op: "resume" });
    expect(h.view("b").status).not.toBe("paused");
  });

  it("disconnected players get a short clock so the hand never stalls", () => {
    const { h } = table(3);
    h.send("c0", { t: "settings", patch: { actionTime: 60 } });
    const v = h.view("c0");
    const seat = v.hand!.toAct!;
    const conn = { 0: "c0", 2: "c1", 4: "c2" }[seat]!;
    h.room.disconnect(conn);
    const other = conn === "c0" ? "c1" : "c0";
    expect(h.view(other).turn!.endsAt - h.now).toBeLessThanOrEqual(10_000);
    h.advance(10_500);
    expect(h.view(other).hand!.toAct).not.toBe(seat);
  });

  it("standing up mid-hand folds you and frees the seat after the hand, cashing out", () => {
    const { h, conns } = table(3);
    const v = h.view("c0");
    const actor = conns[v.hand!.toAct!];
    h.send(actor, { t: "stand" });
    expect(h.view("c0").hand!.players.find((p) => p.seat === v.hand!.toAct)!.folded).toBe(true);
    playOut(h, conns);
    const after = h.view("c0");
    expect(after.seats.filter(Boolean)).toHaveLength(2);
    expect(after.ledger!.entries.some((e) => e.kind === "cashout")).toBe(true);
  });
});

describe("spectators", () => {
  function withSpectator(cards: "none" | "after" | "live") {
    const h = harness();
    h.join("a", "A");
    h.join("b", "B");
    h.join("s", "Spec");
    h.send("a", { t: "settings", patch: { spectatorCards: cards } });
    h.send("a", { t: "sit", seat: 0, buyIn: 1000 });
    h.send("b", { t: "sit", seat: 1, buyIn: 1000 });
    h.send("a", { t: "host", op: "start" });
    h.advance(1000);
    return h;
  }
  it("see no hole cards by default", () => {
    const h = withSpectator("none");
    expect(h.view("s").hand!.players.every((p) => p.hole === null)).toBe(true);
  });
  it("see all hole cards live when the host allows it", () => {
    const h = withSpectator("live");
    expect(h.view("s").hand!.players.every((p) => p.hole?.length === 2)).toBe(true);
    // but players still only see their own
    expect(h.view("a").hand!.players.find((p) => p.seat === 1)!.hole).toBeNull();
  });
});

describe("host powers", () => {
  it("pause freezes the clock and resume restores it", () => {
    const h = harness();
    h.join("a", "A");
    h.join("b", "B");
    h.send("a", { t: "sit", seat: 0, buyIn: 1000 });
    h.send("b", { t: "sit", seat: 1, buyIn: 1000 });
    h.send("a", { t: "host", op: "start" });
    h.advance(1000);
    const seat = h.view("a").hand!.toAct;
    h.send("a", { t: "host", op: "pause" });
    h.advance(120_000);
    expect(h.view("a").hand!.toAct).toBe(seat);
    h.send("a", { t: "host", op: "resume" });
    expect(h.view("a").turn!.endsAt - h.now).toBeGreaterThan(25_000);
  });

  it("kick removes a player and closes their connection", () => {
    const h = harness();
    h.join("a", "A");
    const b = h.join("b", "B");
    h.send("a", { t: "host", op: "kick", id: b.you });
    expect(h.closed).toContain("b");
    expect(h.view("a").members.some((m) => m.id === b.you)).toBe(false);
  });

  it("bots fill seats and play hands to completion on their own", () => {
    const h = harness();
    h.join("a", "A");
    h.send("a", { t: "host", op: "addBot" });
    h.send("a", { t: "host", op: "addBot" });
    h.send("a", { t: "host", op: "addBot" });
    h.send("a", { t: "host", op: "start" });
    for (let i = 0; i < 400; i++) h.advance(2000);
    const v = h.view("a");
    // Bots may bust everyone early (all-ins); then play rightly stops with one player left.
    const alive = v.members.filter((m) => m.stack > 0).length;
    expect(v.handNo > 10 || alive === 1, `hand ${v.handNo}, ${alive} with chips`).toBe(true);
    const inPot = v.hand && !v.hand.complete ? v.hand.pot.total : 0;
    const chips = v.members.reduce((a, m) => a + m.stack, 0) + inPot;
    const bought = v.ledger!.rows.reduce((a, r) => a + r.buyIns - r.cashOuts, 0);
    expect(chips).toBe(bought);
  });

  it("chip adjustments go through the ledger", () => {
    const h = harness();
    const a = h.join("a", "A");
    h.send("a", { t: "sit", seat: 0, buyIn: 1000 });
    h.send("a", { t: "host", op: "adjust", id: a.you, amount: 500 });
    expect(h.view("a").members[0].stack).toBe(1500);
    expect(h.view("a").ledger!.rows[0].buyIns).toBe(1500);
  });

  it("last hand ends the session after the current hand", () => {
    const h = harness();
    h.join("a", "A");
    h.join("b", "B");
    h.send("a", { t: "sit", seat: 0, buyIn: 1000 });
    h.send("b", { t: "sit", seat: 1, buyIn: 1000 });
    h.send("a", { t: "host", op: "start" });
    h.advance(1000);
    h.send("a", { t: "host", op: "endHandsAfterThis" });
    playOut(h, { 0: "a", 1: "b" });
    expect(h.view("a").status).toBe("ended");
  });
});

describe("emote and throw limits", () => {
  const count = (h: ReturnType<typeof harness>, t: string) => h.inbox.get("a")!.filter((m) => m.t === t).length;
  const table = () => {
    const h = harness();
    h.join("a", "A");
    h.join("b", "B");
    h.send("b", { t: "sit", seat: 1, buyIn: 1000 });
    return h;
  };
  const emote = { t: "emote", emote: "wave" };
  const toss = { t: "throw", item: "tomato", target: 1 };

  it("the host sets how often each player may emote and throw, separately", () => {
    const h = table();
    h.send("a", { t: "settings", patch: { emoteCooldown: 3, throwCooldown: 20 } });
    for (const m of [emote, emote, toss, toss]) h.send("a", m);
    expect([count(h, "emote"), count(h, "throw")]).toEqual([1, 1]);
    expect(h.errors("a")).toEqual(["You can emote again in 3 s", "You can throw again in 20 s"]);
    h.send("b", emote); // someone else's wait is their own
    expect(count(h, "emote")).toBe(2);
    h.advance(3000);
    for (const m of [emote, toss]) h.send("a", m);
    expect([count(h, "emote"), count(h, "throw")]).toEqual([3, 1]);
    h.advance(17_000);
    h.send("a", toss);
    expect(count(h, "throw")).toBe(2);
  });

  it("0 means no limit beyond the flood guard; only the host can change it", () => {
    const h = table();
    h.send("b", { t: "settings", patch: { throwCooldown: 0 } });
    expect(h.view("a").settings.throwCooldown).toBe(5);
    h.send("a", { t: "settings", patch: { throwCooldown: 0 } });
    h.send("a", toss);
    h.advance(500);
    h.send("a", toss);
    expect(count(h, "throw")).toBe(2);
  });
});

describe("ledger", () => {
  const setup = (n = 3) => {
    const h = harness();
    const ids: string[] = [];
    for (let i = 0; i < n; i++) {
      ids.push(h.join(`c${i}`, `P${i}`).you);
      h.send(`c${i}`, { t: "sit", seat: i, buyIn: 1000 });
    }
    h.send("c0", { t: "host", op: "start" });
    h.advance(1500);
    return { h, ids };
  };
  const nets = (h: ReturnType<typeof harness>) => h.view("c0").ledger!.rows.reduce((a, r) => a + r.net, 0);
  const conn = (h: ReturnType<typeof harness>) => `c${h.view("c0").hand!.toAct}`;
  const act = (h: ReturnType<typeof harness>, c: string, action: object) => h.send(c, { t: "act", handNo: h.view(c).handNo, action });

  it("chips in the pot still count for the player who bet them", () => {
    const { h } = setup();
    act(h, conn(h), { type: "raise", to: 300 });
    expect(h.view("c0").hand!.pot.total).toBeGreaterThan(300);
    expect(h.view("c0").ledger!.rows.map((r) => r.net)).toEqual([0, 0, 0]);
  });

  it("a rebuy after folding is kept when the hand goes on", () => {
    const { h, ids } = setup();
    const c = conn(h);
    const id = ids[Number(c[1])];
    act(h, c, { type: "fold" });
    h.send(c, { t: "rebuy", amount: 500 });
    act(h, conn(h), { type: "call" });
    expect(h.view(c).members.find((m) => m.id === id)).toMatchObject({ stack: 1500, rebuys: 1 });
    expect(nets(h)).toBe(0);
  });

  it("leaving after a mid-hand rebuy cashes that rebuy out", () => {
    const { h, ids } = setup();
    const c = conn(h);
    const id = ids[Number(c[1])];
    h.send(c, { t: "rebuy", amount: 500 });
    act(h, c, { type: "fold" });
    h.send(c, { t: "stand" });
    expect(h.view("c0").ledger!.rows.find((r) => r.memberId === id)).toMatchObject({ buyIns: 1500, cashOuts: 1500, net: 0 });
  });

  it("taking away more chips than a player has only records what was taken", () => {
    const { h, ids } = setup();
    h.send("c0", { t: "host", op: "adjust", id: ids[1], amount: -5000 });
    act(h, conn(h), { type: "fold" });
    act(h, conn(h), { type: "fold" });
    expect(h.view("c0").hand!.complete).toBe(true);
    expect(nets(h)).toBe(0);
  });

  it("sitting back down counts as a rebuy only after losing everything", () => {
    const h = harness();
    const a = h.join("c0", "A");
    const rebuys = () => h.view("c0").members.find((m) => m.id === a.you)!.rebuys;
    h.send("c0", { t: "sit", seat: 0, buyIn: 1000 });
    h.send("c0", { t: "stand" });
    h.send("c0", { t: "sit", seat: 0, buyIn: 1000 });
    expect(rebuys()).toBe(0);
    h.send("c0", { t: "host", op: "adjust", id: a.you, amount: -1000 });
    h.send("c0", { t: "stand" });
    h.send("c0", { t: "sit", seat: 0, buyIn: 1000 });
    expect(rebuys()).toBe(1);
  });

  it("nets add up to 0 and everyone who bought in is listed, whatever people do mid-hand", () => {
    let seed = 7;
    const rnd = (n: number) => (seed = (seed * 48271) % 2147483647) % n;
    for (let game = 0; game < 15; game++) {
      const { h, ids } = setup(5);
      for (let i = 0; i < 250; i++) {
        const c = `c${rnd(5)}`;
        const k = rnd(12);
        if (k === 0) h.send(c, { t: "stand" });
        else if (k <= 2) h.send(c, { t: "sit", seat: rnd(9), buyIn: 400 + rnd(1600) });
        else if (k === 3) h.send(c, { t: "rebuy", amount: 1 + rnd(900) });
        else if (k === 4) h.send("c0", { t: "host", op: "adjust", id: ids[rnd(5)], amount: rnd(3000) - 1500 });
        else if (k === 5) h.advance(12_000);
        else {
          const v = h.view("c0");
          const actor = v.hand && !v.hand.complete ? v.seats[v.hand.toAct!] : null;
          if (!actor) h.advance(12_000);
          else {
            const who = `c${ids.indexOf(actor)}`;
            const l = h.view(who).hand!.legal!;
            const r = rnd(6);
            act(h, who, r === 0 ? { type: "fold" } : r === 1 && l.canRaise ? { type: "raise", to: rnd(3) ? l.minTo : l.maxTo } : l.canCheck ? { type: "check" } : { type: "call" });
          }
        }
        expect(nets(h), `game ${game}, step ${i}`).toBe(0);
        expect(h.view("c0").ledger!.rows).toHaveLength(5);
      }
      expect(h.view("c0").handNo).toBeGreaterThan(3);
    }
  });
});

describe("ledger settlement", () => {
  it("debtors pay creditors and every transfer balances", () => {
    const t = settle([
      { memberId: "1", name: "A", buyIns: 1000, cashOuts: 2500, onTable: 0, net: 1500 },
      { memberId: "2", name: "B", buyIns: 1000, cashOuts: 0, onTable: 0, net: -1000 },
      { memberId: "3", name: "C", buyIns: 1000, cashOuts: 0, onTable: 500, net: -500 },
    ]);
    expect(t).toEqual([
      { from: "B", to: "A", amount: 1000 },
      { from: "C", to: "A", amount: 500 },
    ]);
  });
});

describe("time between hands", () => {
  const allInHand = (stacks: number[]) => {
    const h = harness();
    const ids = stacks.map((_, i) => h.join(`c${i}`, `P${i}`).you!);
    stacks.forEach((_, i) => h.send(`c${i}`, { t: "sit", seat: i, buyIn: 1000 }));
    stacks.forEach((st, i) => st !== 1000 && h.send("c0", { t: "host", op: "adjust", id: ids[i], amount: st - 1000 }));
    h.send("c0", { t: "host", op: "start" });
    h.advance(1000);
    for (let i = 0; i < 20; i++) {
      const v = h.view("c0");
      if (!v.hand || v.hand.complete || v.hand.toAct === null) break;
      const c = `c${v.hand.toAct}`;
      const legal = h.view(c).hand!.legal!;
      h.send(c, { t: "act", handNo: v.handNo, action: legal.canRaise ? { type: "raise", to: legal.maxTo } : { type: "call" } });
    }
    return h;
  };

  it("a quick hand (everyone folds) keeps the host's delay", () => {
    const h = harness();
    h.join("a", "A");
    h.join("b", "B");
    h.send("a", { t: "settings", patch: { rabbitHunt: false, showAllHands: false } });
    h.send("a", { t: "sit", seat: 0, buyIn: 1000 });
    h.send("b", { t: "sit", seat: 1, buyIn: 1000 });
    h.send("a", { t: "host", op: "start" });
    h.advance(1000);
    const v0 = h.view("a");
    const c = v0.hand!.toAct === 0 ? "a" : "b";
    h.send(c, { t: "act", handNo: v0.handNo, action: { type: "fold" } });
    const v = h.view("a");
    expect(v.hand?.complete).toBe(true);
    // The fold, one award and its banner fit inside the host's delay (give or take a frame).
    expect(v.nextHandAt! - h.now).toBeGreaterThanOrEqual(v.settings.nextHandDelay * 1000);
    expect(v.nextHandAt! - h.now).toBeLessThan(v.settings.nextHandDelay * 1000 + 500);
  });

  it("after a fold-out it deals the rest of the board, turns up every hand with its name, and waits for it", () => {
    const h = harness();
    h.join("a", "A");
    h.join("b", "B");
    h.send("a", { t: "settings", patch: { autoRabbit: true } });
    h.send("a", { t: "sit", seat: 0, buyIn: 1000 });
    h.send("b", { t: "sit", seat: 1, buyIn: 1000 });
    h.send("a", { t: "host", op: "start" });
    h.advance(1000);
    const v0 = h.view("a");
    const c = v0.hand!.toAct === 0 ? "a" : "b";
    // Before the hand ends nobody sees the other hand.
    expect(h.view("a").hand!.players.find((p) => p.seat === 1)!.hole).toBeNull();
    h.send(c, { t: "act", handNo: v0.handNo, action: { type: "fold" } });
    const v = h.view("a");
    expect(v.hand?.complete).toBe(true);
    expect(v.rabbit).toHaveLength(5);
    expect(v.shown.map((x) => x.seat).sort()).toEqual([0, 1]);
    for (const x of v.shown) expect(x.handName).toBeTruthy();
    const all = [...v.shown.flatMap((x) => x.hole), ...v.rabbit!];
    expect(new Set(all).size).toBe(all.length);
    // The next deal waits for five slow board cards and two reveals.
    expect(v.nextHandAt! - h.now).toBeGreaterThan(v.settings.nextHandDelay * 1000 + 3000);
  });

  it("by default the rest of the board waits for anyone's Show the rest, once, and the next deal waits for it", () => {
    const h = harness();
    h.join("a", "A");
    h.join("b", "B");
    h.join("c", "C");
    h.send("a", { t: "sit", seat: 0, buyIn: 1000 });
    h.send("b", { t: "sit", seat: 1, buyIn: 1000 });
    h.send("a", { t: "host", op: "start" });
    h.advance(1000);
    const v0 = h.view("a");
    expect(v0.settings.rabbitHunt).toBe(true);
    expect(v0.settings.autoRabbit).toBe(false);
    // Not while the hand is live.
    h.send("b", { t: "rabbit" });
    expect(h.view("a").rabbit).toBeNull();
    h.send(v0.hand!.toAct === 0 ? "a" : "b", { t: "act", handNo: v0.handNo, action: { type: "fold" } });
    let v = h.view("a");
    expect(v.hand?.complete).toBe(true);
    expect(v.rabbit).toBeNull();
    const before = v.nextHandAt!;
    h.send("b", { t: "rabbit" });
    v = h.view("a");
    expect(v.rabbit).toHaveLength(5);
    const all = [...v.shown.flatMap((x) => x.hole), ...v.rabbit!];
    expect(new Set(all).size).toBe(all.length);
    // The next deal moves back so the cards can turn over first.
    expect(v.nextHandAt!).toBeGreaterThanOrEqual(h.now + 5 * (650 + 450));
    expect(v.nextHandAt!).toBeGreaterThanOrEqual(before);
    // A second press changes nothing.
    const first = v.rabbit;
    h.send("a", { t: "rabbit" });
    expect(h.view("a").rabbit).toEqual(first);
  });

  it("Show the rest is refused when the host turned it off", () => {
    const h = harness();
    h.join("a", "A");
    h.join("b", "B");
    h.send("a", { t: "settings", patch: { rabbitHunt: false } });
    h.send("a", { t: "sit", seat: 0, buyIn: 1000 });
    h.send("b", { t: "sit", seat: 1, buyIn: 1000 });
    h.send("a", { t: "host", op: "start" });
    h.advance(1000);
    const v0 = h.view("a");
    h.send(v0.hand!.toAct === 0 ? "a" : "b", { t: "act", handNo: v0.handNo, action: { type: "fold" } });
    h.send("b", { t: "rabbit" });
    expect(h.view("a").rabbit).toBeNull();
    expect(h.errors("b")).toContain("Rabbit hunting is off");
  });

  it("with autoNextHand off, the next hand waits for the host, then deals once the show is over", () => {
    const h = harness();
    h.join("a", "A");
    h.join("b", "B");
    h.send("a", { t: "settings", patch: { autoNextHand: false } });
    h.send("a", { t: "sit", seat: 0, buyIn: 1000 });
    h.send("b", { t: "sit", seat: 1, buyIn: 1000 });
    h.send("a", { t: "host", op: "start" });
    h.advance(1000);
    const v0 = h.view("a");
    h.send(v0.hand!.toAct === 0 ? "a" : "b", { t: "act", handNo: v0.handNo, action: { type: "fold" } });
    let v = h.view("a");
    expect(v.awaitingNext).toBe(true);
    expect(v.nextHandAt).toBeNull();
    h.advance(60_000);
    expect(h.view("a").handNo).toBe(v0.handNo); // nothing dealt by itself
    // Only the host can deal it.
    h.send("b", { t: "host", op: "nextHand" });
    expect(h.view("a").awaitingNext).toBe(true);
    h.send("a", { t: "host", op: "nextHand" });
    v = h.view("a");
    expect(v.awaitingNext).toBe(false);
    h.advance(1000);
    expect(h.view("a").handNo).toBe(v0.handNo + 1);
  });

  it("a new room waits for the host's Deal next hand by default", () => {
    const h = harness({ auto: false });
    h.join("a", "A");
    h.join("b", "B");
    h.send("a", { t: "sit", seat: 0, buyIn: 1000 });
    h.send("b", { t: "sit", seat: 1, buyIn: 1000 });
    h.send("a", { t: "host", op: "start" });
    h.advance(1000);
    const v0 = h.view("a");
    expect(v0.settings.autoNextHand).toBe(false);
    h.send(v0.hand!.toAct === 0 ? "a" : "b", { t: "act", handNo: v0.handNo, action: { type: "fold" } });
    h.advance(60_000);
    expect(h.view("a").awaitingNext).toBe(true);
    expect(h.view("a").handNo).toBe(v0.handNo);
  });

  it("the host can shuffle who sits where, but not mid-hand", () => {
    const h = harness();
    const ids = ["a", "b", "c", "d"].map((c, i) => {
      const w = h.join(c, c.toUpperCase());
      h.send(c, { t: "sit", seat: i * 2, buyIn: 1000 });
      return w.you;
    });
    const seatsOf = () => ids.map((id) => h.view("a").members.find((m) => m.id === id)!.seat);
    const before = seatsOf();
    h.send("b", { t: "host", op: "shuffleSeats" });
    expect(h.errors("b")).toContain("Only the host can do that");
    let moved = false;
    for (let i = 0; i < 5 && !moved; i++) {
      h.send("a", { t: "host", op: "shuffleSeats" });
      moved = seatsOf().some((s, k) => s !== before[k]);
    }
    expect(moved).toBe(true);
    expect([...seatsOf()].sort()).toEqual([0, 2, 4, 6]); // same seats, new order
    h.send("a", { t: "host", op: "start" });
    h.advance(1000);
    h.send("a", { t: "host", op: "shuffleSeats" });
    expect(h.errors("a")).toContain("Shuffle seats between hands");
  });

  it("switching autoNextHand back on while waiting carries on by itself", () => {
    const h = harness();
    h.join("a", "A");
    h.join("b", "B");
    h.send("a", { t: "settings", patch: { autoNextHand: false } });
    h.send("a", { t: "sit", seat: 0, buyIn: 1000 });
    h.send("b", { t: "sit", seat: 1, buyIn: 1000 });
    h.send("a", { t: "host", op: "start" });
    h.advance(1000);
    const v0 = h.view("a");
    h.send(v0.hand!.toAct === 0 ? "a" : "b", { t: "act", handNo: v0.handNo, action: { type: "fold" } });
    h.advance(20_000);
    h.send("a", { t: "settings", patch: { autoNextHand: true } });
    h.advance(1000);
    expect(h.view("a").handNo).toBe(v0.handNo + 1);
  });

  it("with showAllHands off, folded hands stay hidden", () => {
    const h = harness();
    h.join("a", "A");
    h.join("b", "B");
    h.send("a", { t: "settings", patch: { showAllHands: false } });
    h.send("a", { t: "sit", seat: 0, buyIn: 1000 });
    h.send("b", { t: "sit", seat: 1, buyIn: 1000 });
    h.send("a", { t: "host", op: "start" });
    h.advance(1000);
    const v0 = h.view("a");
    const folder = v0.hand!.toAct!;
    h.send(folder === 0 ? "a" : "b", { t: "act", handNo: v0.handNo, action: { type: "fold" } });
    const v = h.view(folder === 0 ? "b" : "a");
    expect(v.shown).toEqual([]);
    expect(v.hand!.players.find((p) => p.seat === folder)!.hole).toBeNull();
  });

  it("an all-in runout waits for the whole show, not just the host's delay", () => {
    const h = allInHand([1000, 1000]);
    expect(h.view("c0").nextHandAt! - h.now).toBeGreaterThan(10_000);
  });

  it("several all-ins and side pots wait until the clients have shown every pot", () => {
    const h = allInHand([30, 60, 120, 1000]);
    const v = h.view("c0");
    expect(v.hand?.complete).toBe(true);
    const awards = (h.inbox.get("c0") ?? []).flatMap((m) => (m.t === "state" ? m.events : [])).filter((e) => e.type === "award");
    expect(awards.length).toBeGreaterThanOrEqual(3);
    // Runout + 4 reveals + 3-4 awards + the last banner is longer than the host's 7.5 s.
    expect(v.nextHandAt! - h.now).toBeGreaterThan(v.settings.nextHandDelay * 1000 + 2500);
  });
});
