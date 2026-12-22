// One hand of Texas Hold'em as a pure state machine.
// startHand() and applyAction() never mutate their inputs; they return a new state plus the
// events that happened, which the server broadcasts and the client animates.
import type { Card } from "./cards";
import { evaluate, type HandValue } from "./evaluator";

export type BettingType = "NL" | "PL" | "FL";
export type Street = "preflop" | "flop" | "turn" | "river";
export type AnteType = "none" | "each" | "bb";

export interface HandConfig {
  betting: BettingType;
  smallBlind: number;
  bigBlind: number;
  ante: number;
  anteType: AnteType;
  /** Max bets+raises per street in fixed limit (default 4). */
  limitCap?: number;
}

export interface HandPlayerInit {
  seat: number;
  id: string;
  stack: number;
}

export interface HandPlayer {
  seat: number;
  id: string;
  /** Chips behind (not yet put in). */
  stack: number;
  /** Chips put in on the current street. */
  committed: number;
  /** All chips put in this hand, including the current street. */
  total: number;
  hole: Card[];
  folded: boolean;
  allIn: boolean;
  /** Acted on the current street. */
  acted: boolean;
  /** currentBet right after this player last acted; used to decide if action re-opened. */
  actedLevel: number;
}

export interface Pot {
  amount: number;
  eligible: number[];
}

export interface PotResult extends Pot {
  winners: { seat: number; amount: number }[];
  handName: string | null;
}

export interface HandResult {
  pots: PotResult[];
  reveals: { seat: number; hole: Card[]; hand: HandValue }[];
  /** Net chips won (+) or lost (−) this hand, by seat. */
  net: Record<number, number>;
  wentToShowdown: boolean;
}

export interface HandState {
  config: HandConfig;
  button: number;
  sbSeat: number;
  bbSeat: number;
  players: HandPlayer[];
  deck: Card[];
  board: Card[];
  burned: Card[];
  street: Street;
  complete: boolean;
  toAct: number | null;
  currentBet: number;
  /** Size of the last full bet/raise on this street: the minimum raise increment. */
  minRaise: number;
  /** Bets + raises on this street (for the fixed-limit cap). */
  bets: number;
  lastAggressor: number | null;
  result: HandResult | null;
}

export type Action =
  | { type: "fold" }
  | { type: "check" }
  | { type: "call" }
  /** Bet or raise so that this street's total for the player becomes `to`. */
  | { type: "raise"; to: number };

export type HandEvent =
  | { type: "post"; seat: number; kind: "sb" | "bb" | "ante"; amount: number; allIn: boolean }
  | { type: "deal"; seats: number[] }
  | { type: "action"; seat: number; action: "fold" | "check" | "call" | "bet" | "raise"; amount: number; to: number; allIn: boolean }
  | { type: "return"; seat: number; amount: number }
  /** `runout`: nobody can bet any more (all-in), so the rest of the board just falls: worth a pause. */
  | { type: "street"; street: Street; cards: Card[]; runout: boolean }
  | { type: "showdown"; reveals: { seat: number; hole: Card[]; handName: string; cards: Card[] }[] }
  | { type: "award"; pot: number; amount: number; winners: { seat: number; amount: number }[]; handName: string | null }
  | { type: "end" };

export class RuleError extends Error {}

export interface Legal {
  seat: number;
  canFold: boolean;
  canCheck: boolean;
  callAmount: number;
  /** Raise/bet allowed at all. */
  canRaise: boolean;
  /** Smallest legal "to" (may equal maxTo when only all-in is possible). */
  minTo: number;
  maxTo: number;
  /** Chips the player can put in this street in total (all-in level). */
  allInTo: number;
  isBet: boolean;
}

// ---------------------------------------------------------------------------

const clone = (s: HandState): HandState => ({
  ...s,
  players: s.players.map((p) => ({ ...p, hole: [...p.hole] })),
  deck: [...s.deck],
  board: [...s.board],
  burned: [...s.burned],
});

const bySeat = (s: HandState, seat: number) => {
  const p = s.players.find((x) => x.seat === seat);
  if (!p) throw new RuleError(`seat ${seat} is not in this hand`);
  return p;
};

/** Players in clockwise order starting after `seat`. */
function after(s: HandState, seat: number): HandPlayer[] {
  const ps = s.players;
  const i = ps.findIndex((p) => p.seat > seat);
  const start = i === -1 ? 0 : i;
  return [...ps.slice(start), ...ps.slice(0, start)];
}

const potTotal = (s: HandState) => s.players.reduce((a, p) => a + p.total, 0);

function put(p: HandPlayer, amount: number) {
  const a = Math.min(amount, p.stack);
  p.stack -= a;
  p.committed += a;
  p.total += a;
  if (p.stack === 0) p.allIn = true;
  return a;
}

function needsToAct(s: HandState, p: HandPlayer): boolean {
  if (p.folded || p.allIn) return false;
  const othersActive = s.players.some((o) => o !== p && !o.folded && !o.allIn);
  if (!othersActive && p.committed >= s.currentBet) return false;
  return !p.acted || p.committed < s.currentBet;
}

function betUnit(s: HandState) {
  return s.street === "preflop" || s.street === "flop" ? s.config.bigBlind : s.config.bigBlind * 2;
}

// ---------------------------------------------------------------------------

/**
 * Starts a hand. `players` must be the seats dealt in, each with chips. `button` must be one of
 * them. `deck` is a shuffled deck; cards are taken from the front.
 */
export function startHand(players: HandPlayerInit[], button: number, config: HandConfig, deck: Card[]) {
  if (players.length < 2) throw new RuleError("need at least two players");
  if (players.some((p) => p.stack <= 0)) throw new RuleError("every player needs chips");
  const sorted = [...players].sort((a, b) => a.seat - b.seat);
  if (!sorted.some((p) => p.seat === button)) throw new RuleError("button must be on a dealt-in seat");

  const s: HandState = {
    config,
    button,
    sbSeat: -1,
    bbSeat: -1,
    players: sorted.map((p) => ({
      seat: p.seat,
      id: p.id,
      stack: p.stack,
      committed: 0,
      total: 0,
      hole: [],
      folded: false,
      allIn: false,
      acted: false,
      actedLevel: 0,
    })),
    deck: [...deck],
    board: [],
    burned: [],
    street: "preflop",
    complete: false,
    toAct: null,
    currentBet: 0,
    minRaise: config.bigBlind,
    bets: 1,
    lastAggressor: null,
    result: null,
  };
  const events: HandEvent[] = [];

  // Heads-up: the button posts the small blind and acts first preflop.
  const order = after(s, button);
  const headsUp = s.players.length === 2;
  const sb = headsUp ? bySeat(s, button) : order[0];
  const bb = headsUp ? order[0] : order[1];
  s.sbSeat = sb.seat;
  s.bbSeat = bb.seat;

  // Antes are dead money: they count toward the pot but not toward the bet to call.
  if (config.anteType !== "none" && config.ante > 0) {
    const payers = config.anteType === "each" ? order : [bb];
    for (const p of payers) {
      const a = Math.min(config.ante, p.stack);
      p.stack -= a;
      p.total += a;
      if (p.stack === 0) p.allIn = true;
      events.push({ type: "post", seat: p.seat, kind: "ante", amount: a, allIn: p.allIn });
    }
  }

  const postBlind = (p: HandPlayer, amount: number, kind: "sb" | "bb") => {
    if (p.allIn) return;
    const a = put(p, amount);
    events.push({ type: "post", seat: p.seat, kind, amount: a, allIn: p.allIn });
  };
  postBlind(sb, config.smallBlind, "sb");
  postBlind(bb, config.bigBlind, "bb");
  // Players must call the full big blind even if the big blind is short.
  s.currentBet = config.bigBlind;

  // Deal two cards each, one at a time, starting left of the button.
  const dealOrder = after(s, button);
  for (let round = 0; round < 2; round++) {
    for (const p of dealOrder) {
      const c = s.deck.shift();
      if (!c) throw new RuleError("deck ran out");
      p.hole.push(c);
    }
  }
  events.push({ type: "deal", seats: dealOrder.map((p) => p.seat) });

  const first = after(s, s.bbSeat).find((p) => needsToAct(s, p));
  if (first) s.toAct = first.seat;
  else advanceStreet(s, events);
  return { state: s, events };
}

/** What the player to act may do. */
export function legalActions(s: HandState): Legal | null {
  if (s.complete || s.toAct === null) return null;
  const p = bySeat(s, s.toAct);
  const toCall = Math.max(0, s.currentBet - p.committed);
  const callAmount = Math.min(toCall, p.stack);
  const allInTo = p.committed + p.stack;
  const othersCanAct = s.players.some((o) => o !== p && !o.folded && !o.allIn);
  const reopened = !p.acted || s.currentBet - p.actedLevel >= s.minRaise;
  const capped = s.config.betting === "FL" && s.bets >= (s.config.limitCap ?? 4);
  const canRaise = othersCanAct && reopened && !capped && allInTo > s.currentBet;

  let minTo = s.currentBet + s.minRaise;
  let maxTo = allInTo;
  if (s.config.betting === "FL") {
    minTo = s.currentBet + betUnit(s);
    maxTo = minTo;
  } else if (s.config.betting === "PL") {
    maxTo = s.currentBet + potTotal(s) + toCall;
  }
  maxTo = Math.min(maxTo, allInTo);
  if (minTo > allInTo) minTo = allInTo; // only an all-in (for less) is possible
  if (minTo > maxTo) minTo = maxTo;

  return {
    seat: p.seat,
    canFold: true,
    canCheck: toCall === 0,
    callAmount,
    canRaise,
    minTo,
    maxTo,
    allInTo,
    isBet: s.currentBet === 0,
  };
}

export function applyAction(state: HandState, seat: number, action: Action) {
  if (state.complete) throw new RuleError("hand is over");
  if (state.toAct !== seat) throw new RuleError(`not seat ${seat}'s turn`);
  const s = clone(state);
  const legal = legalActions(s)!;
  const p = bySeat(s, seat);
  const events: HandEvent[] = [];

  switch (action.type) {
    case "fold": {
      p.folded = true;
      p.acted = true;
      events.push({ type: "action", seat, action: "fold", amount: 0, to: p.committed, allIn: false });
      break;
    }
    case "check": {
      if (!legal.canCheck) throw new RuleError("cannot check facing a bet");
      p.acted = true;
      p.actedLevel = s.currentBet;
      events.push({ type: "action", seat, action: "check", amount: 0, to: p.committed, allIn: false });
      break;
    }
    case "call": {
      if (legal.callAmount === 0) throw new RuleError("nothing to call; check instead");
      const a = put(p, legal.callAmount);
      p.acted = true;
      p.actedLevel = s.currentBet;
      events.push({ type: "action", seat, action: "call", amount: a, to: p.committed, allIn: p.allIn });
      break;
    }
    case "raise": {
      const to = action.to;
      if (!Number.isInteger(to)) throw new RuleError("raise must be a whole number of chips");
      if (!legal.canRaise) throw new RuleError("raising is not allowed now");
      const allInForLess = to === legal.allInTo && legal.allInTo < legal.minTo;
      if (!allInForLess && (to < legal.minTo || to > legal.maxTo)) {
        throw new RuleError(`raise to must be between ${legal.minTo} and ${legal.maxTo}`);
      }
      const isBet = s.currentBet === 0;
      const increase = to - s.currentBet;
      const full = s.config.betting === "FL" ? increase >= betUnit(s) : increase >= s.minRaise;
      const a = put(p, to - p.committed);
      if (full) {
        if (s.config.betting !== "FL") s.minRaise = increase;
        s.bets += 1;
        s.lastAggressor = seat;
      }
      s.currentBet = to;
      p.acted = true;
      p.actedLevel = to;
      events.push({ type: "action", seat, action: isBet ? "bet" : "raise", amount: a, to, allIn: p.allIn });
      break;
    }
    default:
      throw new RuleError("unknown action");
  }

  advance(s, events, seat);
  return { state: s, events };
}

/** Called when the player to act is away: check if free, otherwise fold. */
export function autoAction(s: HandState): Action {
  const l = legalActions(s);
  return l?.canCheck ? { type: "check" } : { type: "fold" };
}

// ---------------------------------------------------------------------------

function advance(s: HandState, events: HandEvent[], fromSeat: number) {
  const live = s.players.filter((p) => !p.folded);
  if (live.length === 1) {
    returnUncalled(s, events);
    finish(s, events, false);
    return;
  }
  const next = after(s, fromSeat).find((p) => needsToAct(s, p));
  if (next) {
    s.toAct = next.seat;
    return;
  }
  advanceStreet(s, events);
}

function returnUncalled(s: HandState, events: HandEvent[]) {
  const sorted = [...s.players].sort((a, b) => b.committed - a.committed);
  const [top, second] = sorted;
  if (!top || top.committed === 0) return;
  const diff = top.committed - (second?.committed ?? 0);
  if (diff > 0) {
    top.committed -= diff;
    top.total -= diff;
    top.stack += diff;
    if (top.stack > 0) top.allIn = false;
    events.push({ type: "return", seat: top.seat, amount: diff });
  }
}

const NEXT: Record<Street, Street | null> = { preflop: "flop", flop: "turn", turn: "river", river: null };

/** Ends the current betting round and deals on until someone must act or the hand is over. */
function advanceStreet(s: HandState, events: HandEvent[]) {
  for (;;) {
    returnUncalled(s, events);
    for (const p of s.players) {
      p.committed = 0;
      p.acted = false;
      p.actedLevel = 0;
    }
    s.currentBet = 0;
    s.minRaise = s.config.bigBlind;
    s.bets = 0;
    s.toAct = null;

    const next = NEXT[s.street];
    if (!next) {
      finish(s, events, true);
      return;
    }
    s.street = next;
    const burn = s.deck.shift();
    if (burn) s.burned.push(burn);
    const n = next === "flop" ? 3 : 1;
    const cards = s.deck.splice(0, n);
    if (cards.length < n) throw new RuleError("deck ran out");
    s.board.push(...cards);
    const canBet = s.players.filter((p) => !p.folded && !p.allIn).length;
    events.push({ type: "street", street: next, cards, runout: canBet <= 1 });

    const first = after(s, s.button).find((p) => needsToAct(s, p));
    if (first) {
      s.toAct = first.seat;
      return;
    }
    // Nobody can bet (all-in): keep dealing to the river.
  }
}

/** Splits contributions into the main pot and side pots. */
export function computePots(players: Pick<HandPlayer, "seat" | "total" | "folded">[]): Pot[] {
  const levels = [...new Set(players.filter((p) => !p.folded && p.total > 0).map((p) => p.total))].sort((a, b) => a - b);
  const pots: Pot[] = [];
  let prev = 0;
  for (const lvl of levels) {
    const amount = players.reduce((a, p) => a + Math.min(p.total, lvl) - Math.min(p.total, prev), 0);
    const eligible = players.filter((p) => !p.folded && p.total >= lvl).map((p) => p.seat);
    if (amount > 0) {
      // Merge pots with identical eligibility (e.g. a folded player's chips at an in-between level).
      const last = pots[pots.length - 1];
      if (last && last.eligible.length === eligible.length && last.eligible.every((x, i) => x === eligible[i])) last.amount += amount;
      else pots.push({ amount, eligible });
    }
    prev = lvl;
  }
  const leftover = players.reduce((a, p) => a + Math.max(0, p.total - prev), 0);
  if (leftover > 0 && pots.length) pots[pots.length - 1].amount += leftover;
  return pots;
}

/** Splits `amount` between winners; odd chips go one each starting left of the button. */
export function splitPot(amount: number, winnerSeats: number[], button: number): { seat: number; amount: number }[] {
  const ordered = [...winnerSeats].sort((a, b) => ((a - button + 1000) % 1000 || 1000) - ((b - button + 1000) % 1000 || 1000));
  const share = Math.floor(amount / ordered.length);
  let odd = amount - share * ordered.length;
  return ordered.map((seat) => {
    const extra = odd > 0 ? 1 : 0;
    odd -= extra;
    return { seat, amount: share + extra };
  });
}

function finish(s: HandState, events: HandEvent[], showdown: boolean) {
  const live = s.players.filter((p) => !p.folded);
  const before = new Map(s.players.map((p) => [p.seat, p.stack + p.total]));
  const reveals: HandResult["reveals"] = [];
  const values = new Map<number, HandValue>();

  if (showdown && live.length > 1) {
    for (const p of after(s, s.button)) {
      if (p.folded) continue;
      const v = evaluate([...p.hole, ...s.board]);
      values.set(p.seat, v);
      reveals.push({ seat: p.seat, hole: [...p.hole], hand: v });
    }
    events.push({
      type: "showdown",
      reveals: reveals.map((r) => ({ seat: r.seat, hole: r.hole, handName: r.hand.name, cards: r.hand.cards })),
    });
  }

  const pots = computePots(s.players);
  const results: PotResult[] = pots.map((pot, i) => {
    let winnerSeats: number[];
    let handName: string | null = null;
    if (values.size) {
      const best = Math.max(...pot.eligible.map((seat) => values.get(seat)!.score));
      winnerSeats = pot.eligible.filter((seat) => values.get(seat)!.score === best);
      handName = values.get(winnerSeats[0])!.name;
    } else {
      winnerSeats = pot.eligible;
    }
    const winners = splitPot(pot.amount, winnerSeats, s.button);
    for (const w of winners) bySeat(s, w.seat).stack += w.amount;
    events.push({ type: "award", pot: i, amount: pot.amount, winners, handName });
    return { ...pot, winners, handName };
  });

  for (const p of s.players) {
    p.total = 0;
    p.committed = 0;
  }
  const net: Record<number, number> = {};
  for (const p of s.players) net[p.seat] = p.stack - before.get(p.seat)!;

  s.complete = true;
  s.toAct = null;
  s.result = { pots: results, reveals, net, wentToShowdown: showdown && live.length > 1 };
  events.push({ type: "end" });
}

/** Chips on the table: collected pot (from previous streets) and current bets. */
export function potSummary(s: HandState) {
  const bets = s.players.reduce((a, p) => a + p.committed, 0);
  const total = potTotal(s);
  const collected = s.players.map((p) => ({ ...p, total: p.total - p.committed }));
  return { total, collected: total - bets, bets, pots: computePots(collected) };
}
