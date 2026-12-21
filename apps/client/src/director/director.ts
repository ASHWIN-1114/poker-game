// The animation director: plays each batch of server events in order with timing (deal one card
// at a time, pause before the river, hold on the winner), then snaps the stage to the batch's
// authoritative view. If batches pile up (hidden tab, slow device) it fast-forwards.
import type { RoomEvent, RoomView } from "@poker/protocol";
import { play, type Sfx } from "../audio/sfx";
import { onBatch, useApp } from "../state/store";
import { emptySeat, MAX_SEATS, patchSeat, useStage, type StageSeat } from "../state/stage";

type Batch = { view: RoomView; events: RoomEvent[] };

const queue: Batch[] = [];
let running = false;
let fast = false;
let bannerSeq = 0;

const HAND_TIER: Record<string, number> = {
  "High Card": 0,
  Pair: 1,
  "Two Pair": 2,
  "Three of a Kind": 3,
  Straight: 4,
  Flush: 5,
  "Full House": 6,
  "Four of a Kind": 7,
  "Straight Flush": 8,
  "Royal Flush": 9,
};
export const handTier = (name: string | null) => {
  if (!name) return 0;
  // Longest first, so "Straight Flush" is not read as "Straight".
  const key = Object.keys(HAND_TIER)
    .sort((a, b) => b.length - a.length)
    .find((k) => name.startsWith(k));
  return key ? HAND_TIER[key] : 0;
};

const sleep = (ms: number) => (fast ? Promise.resolve() : new Promise<void>((r) => setTimeout(r, ms)));
const sfx = (s: Sfx, size?: number) => {
  if (!fast) play(s, size);
};

export function startDirector() {
  return onBatch((b) => {
    queue.push(b);
    if (!running) void run();
  });
}

async function run() {
  running = true;
  while (queue.length) {
    const b = queue.shift()!;
    fast = queue.length > 1 || document.hidden;
    try {
      for (const ev of b.events) await step(ev, b.view);
    } catch (e) {
      console.error("director", e);
    }
    syncFromView(b.view);
  }
  running = false;
}

const nameAt = (v: RoomView, seat: number) => {
  const id = v.seats[seat];
  return v.members.find((m) => m.id === id)?.name ?? `Seat ${seat + 1}`;
};
const mySeat = (v: RoomView) => v.members.find((m) => m.id === v.you)?.seat ?? null;

function gatherBets() {
  const st = useStage.getState();
  const total = st.seats.reduce((a, s) => a + s.bet, 0);
  if (total === 0) return false;
  useStage.setState({
    pot: st.pot + total,
    potKick: st.potKick + 1,
    seats: st.seats.map((s) => ({ ...s, bet: 0, action: s.folded || s.allIn ? s.action : null })),
  });
  return true;
}

const ACTION_LABEL: Record<string, string> = { fold: "Fold", check: "Check", call: "Call", bet: "Bet", raise: "Raise" };

async function step(ev: RoomEvent, v: RoomView) {
  const now = performance.now();
  switch (ev.type) {
    case "handStart": {
      const players = new Set(v.hand?.players.map((p) => p.seat) ?? []);
      const st = useStage.getState();
      useStage.setState({
        handNo: ev.handNo,
        button: v.hand?.button ?? null,
        board: [],
        pot: 0,
        highlight: [],
        banner: null,
        award: null,
        seats: st.seats.map((s) => ({
          ...s,
          bet: 0,
          inHand: players.has(s.seat),
          folded: false,
          dealt: 0,
          hole: null,
          allIn: false,
          action: null,
          won: 0,
          handName: null,
          mood: "idle",
        })),
      });
      await sleep(500);
      return;
    }
    case "post": {
      patchSeat(ev.seat, (s) => ({
        bet: s.bet + ev.amount,
        stack: s.stack - ev.amount,
        allIn: ev.allIn,
        action: ev.kind === "ante" ? s.action : { label: ev.kind === "sb" ? "Small blind" : "Big blind", kind: "post", at: now },
      }));
      sfx("chip", 0.1);
      await sleep(150);
      return;
    }
    case "deal": {
      const me = mySeat(v);
      const myHole = v.hand?.players.find((p) => p.seat === me)?.hole ?? null;
      for (let r = 1; r <= 2; r++) {
        for (const seat of ev.seats) {
          patchSeat(seat, { dealt: r, hole: seat === me ? myHole : null });
          sfx("card");
          await sleep(75);
        }
      }
      await sleep(250);
      return;
    }
    case "action": {
      const label = ev.allIn ? "All in" : ACTION_LABEL[ev.action];
      const action = { label: ev.action === "raise" || ev.action === "bet" ? `${label} ${ev.to}` : label, kind: ev.allIn ? "allin" : ev.action, at: now };
      if (ev.action === "fold") {
        patchSeat(ev.seat, { folded: true, action, mood: "fold", moodAt: now });
        sfx("fold");
        await sleep(320);
      } else if (ev.action === "check") {
        patchSeat(ev.seat, { action, mood: "idle" });
        sfx("check");
        await sleep(340);
      } else {
        patchSeat(ev.seat, (s) => ({
          bet: ev.to,
          stack: s.stack - ev.amount,
          allIn: ev.allIn,
          action,
          mood: ev.allIn ? "allin" : "bet",
          moodAt: now,
        }));
        const pot = useStage.getState().pot + 1;
        if (ev.allIn) {
          sfx("allin");
          sfx("chips");
        } else sfx("chip", Math.min(1, ev.amount / Math.max(pot, 1)));
        await sleep(ev.allIn ? 900 : 420);
      }
      return;
    }
    case "return": {
      patchSeat(ev.seat, (s) => ({ bet: Math.max(0, s.bet - ev.amount), stack: s.stack + ev.amount }));
      sfx("chip", 0.1);
      await sleep(260);
      return;
    }
    case "street": {
      if (gatherBets()) {
        sfx("chips");
        await sleep(450);
      }
      if (ev.street === "turn") await sleep(350);
      if (ev.street === "river") await sleep(800);
      for (const c of ev.cards) {
        useStage.setState((st) => ({ board: [...st.board, c] }));
        sfx("flip");
        await sleep(ev.street === "flop" ? 170 : 300);
      }
      await sleep(250);
      return;
    }
    case "showdown": {
      if (gatherBets()) {
        sfx("chips");
        await sleep(400);
      }
      for (const r of ev.reveals) {
        patchSeat(r.seat, { hole: r.hole, handName: r.handName });
        sfx("flip");
        await sleep(600);
      }
      return;
    }
    case "award": {
      if (gatherBets()) {
        sfx("chips");
        await sleep(400);
      }
      const st = useStage.getState();
      const winners = ev.winners.map((w) => w.seat);
      const reveal = v.hand?.revealed.find((r) => winners.includes(r.seat));
      useStage.setState({
        pot: Math.max(0, st.pot - ev.amount),
        highlight: reveal ? reveal.cards : [],
        award: { seats: winners, id: ++bannerSeq },
        banner: {
          id: bannerSeq,
          title:
            ev.winners.length > 1
              ? `Split pot: ${ev.winners.map((w) => nameAt(v, w.seat)).join(" & ")}`
              : `${nameAt(v, ev.winners[0].seat)} wins ${ev.amount.toLocaleString()}`,
          sub: ev.handName ?? (ev.winners.length === 1 ? "Everyone else folded" : ""),
          tier: handTier(ev.handName),
        },
        seats: st.seats.map((s) => {
          const w = ev.winners.find((x) => x.seat === s.seat);
          if (w) return { ...s, stack: s.stack + w.amount, won: s.won + w.amount, mood: "win", moodAt: now };
          if (s.inHand && !s.folded && s.handName) return { ...s, mood: "lose", moodAt: now };
          return s;
        }),
      });
      sfx("chips");
      sfx("win");
      await sleep(1500);
      return;
    }
    case "show":
      patchSeat(ev.seat, { hole: ev.hole });
      sfx("flip");
      return;
    case "rabbit":
      useApp.getState().toast(`Rabbit hunt: ${ev.cards.join(" ")}`);
      return;
    case "timeout":
      patchSeat(ev.seat, { action: { label: "Time", kind: "timeout", at: now } });
      return;
    case "joined":
      if (!fast) useApp.getState().toast(`${ev.name} joined the room`);
      return;
    case "left":
      if (!fast) useApp.getState().toast(`${ev.name} left`);
      return;
    default:
      return;
  }
}

/** Make the stage match the server exactly (keeps cosmetic fields like moods and labels). */
export function syncFromView(v: RoomView) {
  const st = useStage.getState();
  const hand = v.hand;
  const sameHand = st.handNo === v.handNo;
  const seats: StageSeat[] = [];
  for (let i = 0; i < MAX_SEATS; i++) {
    const cur = st.seats[i] ?? emptySeat(i);
    const memberId = v.seats[i] ?? null;
    const m = v.members.find((x) => x.id === memberId);
    const hp = hand?.players.find((p) => p.seat === i);
    if (hand && hp && memberId) {
      const shown = hand.revealed.find((r) => r.seat === i)?.hole ?? v.shown.find((x) => x.seat === i)?.hole ?? null;
      seats.push({
        ...cur,
        memberId,
        stack: hp.stack,
        bet: hand.complete ? 0 : hp.committed,
        inHand: true,
        folded: hp.folded,
        allIn: hp.allIn,
        dealt: 2,
        hole: hp.hole ?? shown ?? (sameHand ? cur.hole : null),
        handName: hand.revealed.find((r) => r.seat === i)?.handName ?? (sameHand ? cur.handName : null),
      });
    } else {
      seats.push({ ...emptySeat(i), memberId, stack: m?.stack ?? 0, mood: cur.mood, moodAt: cur.moodAt, action: memberId === cur.memberId ? cur.action : null });
    }
  }
  useStage.setState({
    handNo: v.handNo,
    button: hand?.button ?? null,
    board: hand ? [...hand.board] : [],
    pot: hand && !hand.complete ? hand.pot.collected : 0,
    seats,
    ...(sameHand ? {} : { highlight: [], banner: null, award: null }),
  });
}
