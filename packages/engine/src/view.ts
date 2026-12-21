// What one viewer is allowed to see. Hole cards of other players are never included unless
// they were revealed at showdown (or the viewer is a spectator with "live" visibility).
import type { Card } from "./cards";
import { type HandEvent, type HandState, type Legal, legalActions, potSummary, type Street } from "./hand";

export interface PublicHandPlayer {
  seat: number;
  stack: number;
  committed: number;
  folded: boolean;
  allIn: boolean;
  /** Present only when this viewer may see them. */
  hole: Card[] | null;
  hasCards: boolean;
}

export interface HandView {
  button: number;
  sbSeat: number;
  bbSeat: number;
  street: Street;
  complete: boolean;
  board: Card[];
  toAct: number | null;
  currentBet: number;
  minRaise: number;
  pot: { total: number; collected: number; bets: number; pots: { amount: number; eligible: number[] }[] };
  players: PublicHandPlayer[];
  /** Only for the viewer whose turn it is. */
  legal: Legal | null;
  revealed: { seat: number; hole: Card[]; handName: string; cards: Card[] }[];
}

export type Visibility = "self" | "all";

/**
 * @param viewerSeat the viewer's seat, or null for a spectator.
 * @param visibility "all" shows every hole card (spectator TV view; never use for seated players).
 */
export function viewFor(s: HandState, viewerSeat: number | null, visibility: Visibility = "self"): HandView {
  const revealed = (s.result?.reveals ?? []).map((r) => ({
    seat: r.seat,
    hole: [...r.hole],
    handName: r.hand.name,
    cards: [...r.hand.cards],
  }));
  const shown = new Set(revealed.map((r) => r.seat));
  const seeAll = visibility === "all" && viewerSeat === null;
  const legal = legalActions(s);
  return {
    button: s.button,
    sbSeat: s.sbSeat,
    bbSeat: s.bbSeat,
    street: s.street,
    complete: s.complete,
    board: [...s.board],
    toAct: s.toAct,
    currentBet: s.currentBet,
    minRaise: s.minRaise,
    pot: potSummary(s),
    players: s.players.map((p) => ({
      seat: p.seat,
      stack: p.stack,
      committed: p.committed,
      folded: p.folded,
      allIn: p.allIn,
      hole: p.seat === viewerSeat || shown.has(p.seat) || seeAll ? [...p.hole] : null,
      hasCards: !p.folded,
    })),
    legal: legal && legal.seat === viewerSeat ? legal : null,
    revealed,
  };
}

/** Events are public except nothing in them ever carries hole cards before showdown. */
export function publicEvents(events: HandEvent[]): HandEvent[] {
  return events;
}
