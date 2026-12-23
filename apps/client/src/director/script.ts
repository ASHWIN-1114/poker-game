// The director's script: what one server event looks like on the table, as a list of steps
// (change the stage, play a sound, wait, show a toast). Pure: it never touches the store, the
// clock, audio or the DOM, so it can be unit-tested by folding the steps over a plain Stage.
// The runner (director.ts) executes the steps for real.
import type { RoomEvent, RoomView } from "@poker/protocol";
import type { Sfx } from "../audio/sfx";
import { potWeight } from "../audio/mixer";
import type { Stage, StageSeat } from "../state/stage";
import { handTier } from "./handTier";
import { riverPush, shovePush } from "./drama";
import { T } from "./timing";
import { ACTION_MOTION, cascadeCount, cascadeLastMs, landMs, type ActionMotion } from "../shared/actionTiming";

export type Step =
  | { kind: "set"; fn: (st: Stage) => Partial<Stage> }
  | { kind: "sfx"; name: Sfx; size?: number }
  | { kind: "wait"; ms: number }
  /** `quiet` toasts are skipped while fast-forwarding. */
  | { kind: "toast"; text: string; quiet?: boolean };

export interface ScriptCtx {
  /** Current stage; read lazily, after earlier steps have been applied. */
  get: () => Stage;
  /** Time stamp for labels and moods (performance.now() in the browser). */
  now: number;
  /** Unique id for banners and award bursts. */
  nextId: () => number;
}

const set = (fn: (st: Stage) => Partial<Stage>): Step => ({ kind: "set", fn });
const sfx = (name: Sfx, size?: number): Step => ({ kind: "sfx", name, size });
const wait = (ms: number): Step => ({ kind: "wait", ms });

/**
 * Sounds that belong to a chip move: wait until the scene's chips touch down (ACTION_MOTION), play
 * them, then the rest of the event's pause, so the event takes `total` ms as before (J.2).
 */
function* onTouchdown(m: ActionMotion, total: number, ...sounds: Step[]): Generator<Step> {
  const land = Math.min(landMs(m), total);
  yield wait(land);
  yield* sounds;
  if (total > land) yield wait(total - land);
}

export const seatPatch = (seat: number, patch: Partial<StageSeat> | ((s: StageSeat) => Partial<StageSeat>)) =>
  set((st) => {
    const seats = st.seats.slice();
    const cur = seats[seat];
    seats[seat] = { ...cur, ...(typeof patch === "function" ? patch(cur) : patch) };
    return { seats };
  });

const nameAt = (v: RoomView, seat: number) => {
  const id = v.seats[seat];
  return v.members.find((m) => m.id === id)?.name ?? `Seat ${seat + 1}`;
};
export const mySeat = (v: RoomView) => v.members.find((m) => m.id === v.you)?.seat ?? null;

/** Slide every bet into the pot. Yields nothing when there are no bets. */
function* gatherBets(ctx: ScriptCtx, ms: number, v: RoomView): Generator<Step> {
  const total = ctx.get().seats.reduce((a, s) => a + s.bet, 0);
  if (total === 0) return;
  const weight = potWeight(ctx.get().pot + total, v.settings.bigBlind);
  yield set((st) => ({
    pot: st.pot + total,
    potKick: st.potKick + 1,
    seats: st.seats.map((s) => ({ ...s, bet: 0, action: s.folded || s.allIn ? s.action : null })),
  }));
  yield* onTouchdown(ACTION_MOTION.sweep, ms, sfx("chips", weight));
}

const ACTION_LABEL: Record<string, string> = { fold: "Fold", check: "Check", call: "Call", bet: "Bet", raise: "Raise" };

export function* script(ev: RoomEvent, v: RoomView, ctx: ScriptCtx): Generator<Step> {
  const now = ctx.now;
  switch (ev.type) {
    case "handStart": {
      const players = new Set(v.hand?.players.map((p) => p.seat) ?? []);
      yield set((st) => ({
        handNo: ev.handNo,
        button: v.hand?.button ?? null,
        board: [],
        pot: 0,
        highlight: [],
        banner: null,
        award: null,
        focus: null,
        stamp: null,
        flopPile: false,
        squeeze: null,
        crack: null,
        overview: false,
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
      }));
      yield sfx("shuffle");
      yield wait(T.handStart);
      return;
    }
    case "post": {
      yield seatPatch(ev.seat, (s) => ({
        bet: s.bet + ev.amount,
        stack: s.stack - ev.amount,
        allIn: ev.allIn,
        action: ev.kind === "ante" ? s.action : { label: ev.kind === "sb" ? "Small blind" : "Big blind", kind: "post", at: now },
      }));
      yield* onTouchdown(ACTION_MOTION.post, T.post, sfx("chip", 0.1));
      return;
    }
    case "deal": {
      const me = mySeat(v);
      const myHole = v.hand?.players.find((p) => p.seat === me)?.hole ?? null;
      for (let r = 1; r <= 2; r++) {
        for (const seat of ev.seats) {
          yield seatPatch(seat, { dealt: r, hole: seat === me ? myHole : null });
          yield sfx("card");
          yield wait(T.dealCard);
        }
      }
      yield wait(T.dealEnd);
      return;
    }
    case "action": {
      const label = ev.allIn ? "All in" : ACTION_LABEL[ev.action];
      const action = { label: ev.action === "raise" || ev.action === "bet" ? `${label} ${ev.to}` : label, kind: ev.allIn ? "allin" : ev.action, at: now };
      if (ev.action === "fold") {
        yield seatPatch(ev.seat, { folded: true, action, mood: "fold", moodAt: now });
        yield sfx("fold");
        yield wait(T.fold);
      } else if (ev.action === "check") {
        yield seatPatch(ev.seat, { action, mood: "idle" });
        yield sfx("check");
        yield wait(T.check);
      } else {
        // An all-in winds up first (J.3): the stack coils and the camera starts pushing in on the shover.
        const id = ev.allIn ? ctx.nextId() : 0;
        if (ev.allIn) {
          const strength = shovePush(ev.to, v.settings.bigBlind);
          yield set(() => ({ focus: { id, seat: ev.seat, ms: T.allInWindup + T.allIn, windupMs: T.allInWindup, strength } }));
          yield wait(T.allInWindup);
        }
        yield seatPatch(ev.seat, (s) => ({
          bet: ev.to,
          stack: s.stack - ev.amount,
          allIn: ev.allIn,
          action,
          mood: ev.allIn ? "allin" : "bet",
          moodAt: now,
        }));
        const pot = ctx.get().pot + 1;
        // Raises and all-ins slam down; bets and calls are tossed (the scene's Chips picks the same).
        const motion = ev.allIn || ev.action === "raise" ? ACTION_MOTION.slam : ACTION_MOTION.toss;
        if (ev.allIn) {
          const weight = potWeight(pot + ev.to, v.settings.bigBlind);
          yield* onTouchdown(motion, T.allIn, set(() => ({ stamp: { id, seat: ev.seat } })), sfx("allin", weight), sfx("chips", weight));
        } else yield* onTouchdown(motion, T.bet, sfx("chip", Math.min(1, ev.amount / Math.max(pot, 1))));
      }
      return;
    }
    case "return": {
      yield seatPatch(ev.seat, (s) => ({ bet: Math.max(0, s.bet - ev.amount), stack: s.stack + ev.amount }));
      yield* onTouchdown(ACTION_MOTION.sweep, T.returnChips, sfx("chip", 0.1));
      return;
    }
    case "street": {
      yield* gatherBets(ctx, T.gather, v);
      if (ev.street === "turn") yield wait(T.turnPause);
      const squeeze = ev.runout && ev.street === "river";
      if (ev.street === "river") {
        // The slowest card (J.4): a big pot pushes the camera in on the board for the whole river.
        const strength = riverPush(ctx.get().pot, v.settings.bigBlind, ev.runout);
        if (strength > 0) {
          const ms = T.riverPause + (squeeze ? T.runoutPause + T.squeezeLand + T.squeezePeel + T.runoutCard : T.boardCard) + T.streetEnd;
          yield set(() => ({ focus: { id: ctx.nextId(), seat: null, ms, windupMs: 0, strength } }));
        }
        yield sfx("river");
        yield wait(T.riverPause);
      }
      // A runout (nobody can bet): hold the breath, then turn the cards one at a time.
      if (ev.runout) yield wait(T.runoutPause);
      if (squeeze) {
        // All in on the river: it lands face down, peels up slowly, then snaps over.
        yield set((st) => ({ board: [...st.board, ...ev.cards], squeeze: "down" }));
        yield sfx("card");
        yield wait(T.squeezeLand);
        yield set(() => ({ squeeze: "peel" }));
        yield wait(T.squeezePeel);
        yield set(() => ({ squeeze: null }));
        yield sfx("flip");
        yield wait(T.runoutCard);
      } else if (ev.street === "flop" && !ev.runout) {
        // The flop lands as one face-down pile, then fans out face up.
        yield set((st) => ({ board: [...st.board, ...ev.cards], flopPile: true }));
        yield sfx("card");
        yield wait(T.flopLand);
        yield set(() => ({ flopPile: false }));
        yield sfx("flip");
        yield wait(T.flopFan);
      } else {
        for (const c of ev.cards) {
          yield set((st) => ({ board: [...st.board, c] }));
          yield sfx("flip");
          yield wait(ev.runout ? T.runoutCard : T.boardCard);
        }
      }
      yield wait(T.streetEnd);
      return;
    }
    case "showdown": {
      yield* gatherBets(ctx, T.gatherFinal, v);
      // Betting's done: look down on the whole table before the hands turn up (Y12).
      yield set(() => ({ overview: true }));
      // Turned up one at a time (J.5), each with its rank sting; a held breath before the last one.
      const last = ev.reveals.length - 1;
      for (let i = 0; i <= last; i++) {
        const r = ev.reveals[i];
        if (i === last && last > 0) yield wait(T.revealLast);
        yield seatPatch(r.seat, { hole: r.hole, handName: r.handName });
        yield sfx("flip");
        yield sfx("sting", handTier(r.handName) / 9);
        yield wait(T.reveal);
      }
      return;
    }
    case "award": {
      yield* gatherBets(ctx, T.gatherFinal, v);
      yield set(() => ({ overview: true }));
      const winners = ev.winners.map((w) => w.seat);
      const shown = (v.hand?.revealed ?? []).filter((r) => winners.includes(r.seat));
      // Every winner's five glow (a split lights both hands); the rest of the table dims.
      const highlight = [...new Set(shown.flatMap((r) => r.cards))];
      const id = ctx.nextId();
      if (winners.length > 1) {
        // A split pot cracks into one pile per winner first (J.5).
        yield set(() => ({ crack: { id, seats: winners, amounts: ev.winners.map((w) => w.amount) } }));
        yield sfx("chip", 0.7);
        yield wait(T.splitCrack);
      } else if (shown.length) {
        // A lone showdown winner: the camera cuts in on them while the pot pours over.
        yield set(() => ({ focus: { id: ctx.nextId(), seat: winners[0], ms: T.award, windupMs: 0, strength: 0.35 } }));
      }
      yield set((st) => ({
        pot: Math.max(0, st.pot - ev.amount),
        highlight,
        crack: null,
        award: { seats: winners, id },
        banner: {
          id,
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
      }));
      // Bigger pots and better hands land heavier (a royal flush rings even in a small pot).
      const weight = potWeight(ev.amount, v.settings.bigBlind);
      yield sfx("win", Math.max(weight, handTier(ev.handName) / 9));
      // The pot pours over (J.5): a clatter as the first chips land, a last chip as the stream ends.
      const first = landMs(ACTION_MOTION.cascade);
      const lastLand = Math.min(T.award, cascadeLastMs(Math.max(...ev.winners.map((w) => cascadeCount(w.amount, v.settings.bigBlind)))));
      yield wait(first);
      yield sfx("chips", weight);
      if (lastLand - first > 150) {
        yield wait(lastLand - first);
        yield sfx("chip", 0.3);
      }
      yield wait(T.award - Math.max(first, lastLand - first > 150 ? lastLand : first));
      return;
    }
    case "show":
      yield seatPatch(ev.seat, { hole: ev.hole, handName: ev.handName, shown: true });
      yield sfx("flip");
      yield wait(T.showHand);
      return;
    case "rabbit":
      // The rest of the board, "what would have come", one card at a time.
      for (const c of ev.cards) {
        yield wait(T.rabbitPause);
        yield set((st) => ({ board: [...st.board, c] }));
        yield sfx("flip");
        yield wait(T.rabbitCard);
      }
      return;
    case "timeout":
      yield seatPatch(ev.seat, { action: { label: "Time", kind: "timeout", at: now } });
      return;
    case "joined":
      yield { kind: "toast", text: `${ev.name} joined the room`, quiet: true };
      return;
    case "left":
      yield { kind: "toast", text: `${ev.name} left`, quiet: true };
      return;
    case "host":
      yield { kind: "toast", text: `${ev.name} is the host now`, quiet: true };
      return;
    default:
      return;
  }
}
