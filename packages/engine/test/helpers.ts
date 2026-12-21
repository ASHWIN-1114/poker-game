import { fullDeck, type Card } from "../src/cards";
import { applyAction, startHand, type Action, type HandConfig, type HandState, type HandEvent } from "../src/hand";

export const NL: HandConfig = { betting: "NL", smallBlind: 5, bigBlind: 10, ante: 0, anteType: "none" };

export interface Seat {
  seat: number;
  stack: number;
  hole?: [Card, Card];
}

/**
 * Builds a deck so each seat gets its chosen hole cards and the board comes out as given.
 * Deal order is one card at a time starting left of the button.
 */
export function riggedDeck(seats: Seat[], button: number, board: Card[] = []): Card[] {
  const sorted = [...seats].sort((a, b) => a.seat - b.seat);
  const i = sorted.findIndex((s) => s.seat > button);
  const order = i === -1 ? sorted : [...sorted.slice(i), ...sorted.slice(0, i)];
  const used = new Set<Card>([...seats.flatMap((s) => s.hole ?? []), ...board]);
  const filler = fullDeck().filter((c) => !used.has(c));
  const take = () => filler.shift()!;
  const deck: Card[] = [];
  for (let r = 0; r < 2; r++) for (const s of order) deck.push(s.hole ? s.hole[r] : take());
  const b = [...board];
  const next = () => b.shift() ?? take();
  deck.push(take(), next(), next(), next()); // burn + flop
  deck.push(take(), next()); // burn + turn
  deck.push(take(), next()); // burn + river
  deck.push(...filler);
  return deck;
}

export function deal(seats: Seat[], button: number, config: HandConfig = NL, board: Card[] = []) {
  const deck = riggedDeck(seats, button, board);
  return startHand(
    seats.map((s) => ({ seat: s.seat, id: `p${s.seat}`, stack: s.stack })),
    button,
    config,
    deck,
  );
}

/** Applies a script of actions, checking it's each seat's turn. Returns final state + all events. */
export function play(start: { state: HandState; events: HandEvent[] }, script: [number, Action][]) {
  let state = start.state;
  const events = [...start.events];
  for (const [seat, action] of script) {
    const r = applyAction(state, seat, action);
    state = r.state;
    events.push(...r.events);
  }
  return { state, events };
}

export const F = { type: "fold" } as const;
export const X = { type: "check" } as const;
export const C = { type: "call" } as const;
export const R = (to: number) => ({ type: "raise", to }) as const;

export const stacks = (s: HandState) => Object.fromEntries(s.players.map((p) => [p.seat, p.stack]));
