// Every pause the client's director makes, in milliseconds, in one place. Tune feel here, not in
// the director script. It lives in protocol because the server uses it too: it never deals the next
// hand before every client has finished showing the last one (`showMs`).
import type { RoomEvent } from "./index";

export const T = {
  handStart: 500,
  post: 150,
  dealCard: 75,
  dealEnd: 250,
  fold: 320,
  check: 340,
  bet: 420,
  allIn: 900,
  /** Before an all-in's chips move: the stack coils up and the camera starts its push (J.3). */
  allInWindup: 320,
  returnChips: 260,
  /** Bets slide into the pot at the end of a street. */
  gather: 450,
  /** Same, before showdown or an award. */
  gatherFinal: 400,
  turnPause: 350,
  riverPause: 800,
  /** The flop lands as one face-down pile, then fans out face up (J.4). */
  flopLand: 300,
  flopFan: 480,
  boardCard: 300,
  streetEnd: 250,
  reveal: 600,
  /** Showdown (J.5): a held breath before the last hand turns up, when more than one is shown. */
  revealLast: 450,
  /** A split pot cracks into one pile per winner before the chips pour out (J.5). */
  splitCrack: 380,
  /** All-in runout: a held breath before each street nobody can bet on any more, then card by card. */
  runoutPause: 1100,
  runoutCard: 600,
  /** An all-in river is squeezed (J.4): lands face down, peels up slowly, then snaps over (runoutCard). */
  squeezeLand: 380,
  squeezePeel: 950,
  /** Rest of the board after a hand ended early ("what would have come"), card by card. */
  rabbitPause: 650,
  rabbitCard: 450,
  /** Each hand turned up at the end (showAllHands or a player's Show). */
  showHand: 550,
  award: 1500,
  /** How long the result banner stays up after an award starts. */
  banner: 3200,
} as const;

/**
 * An upper bound on how long the director takes to play `events` (the events of one batch),
 * counting every gather as if bets were on the table. Kept in step with director/script.ts by
 * apps/client/test/director.test.ts.
 */
export function showMs(events: readonly RoomEvent[]): number {
  let ms = 0;
  for (const ev of events) {
    switch (ev.type) {
      case "handStart":
        ms += T.handStart;
        break;
      case "post":
        ms += T.post;
        break;
      case "deal":
        ms += ev.seats.length * 2 * T.dealCard + T.dealEnd;
        break;
      case "action":
        ms += ev.action === "fold" ? T.fold : ev.action === "check" ? T.check : ev.allIn ? T.allInWindup + T.allIn : T.bet;
        break;
      case "return":
        ms += T.returnChips;
        break;
      case "street":
        ms += T.gather + (ev.street === "turn" ? T.turnPause : ev.street === "river" ? T.riverPause : 0);
        if (ev.runout) ms += T.runoutPause + ev.cards.length * T.runoutCard + (ev.street === "river" ? T.squeezeLand + T.squeezePeel : 0);
        else ms += ev.street === "flop" ? T.flopLand + T.flopFan : ev.cards.length * T.boardCard;
        ms += T.streetEnd;
        break;
      case "rabbit":
        ms += ev.cards.length * (T.rabbitPause + T.rabbitCard);
        break;
      case "show":
        ms += T.showHand;
        break;
      case "showdown":
        ms += T.gatherFinal + ev.reveals.length * T.reveal + (ev.reveals.length > 1 ? T.revealLast : 0);
        break;
      case "award":
        ms += T.gatherFinal + T.award + (ev.winners.length > 1 ? T.splitCrack : 0);
        break;
    }
  }
  return ms;
}

/** Time from the end of a hand's events until its last banner is gone. */
export function handEndShowMs(events: readonly RoomEvent[]): number {
  const last = events.some((e) => e.type === "award") ? T.banner - T.award : 0;
  return showMs(events) + Math.max(0, last);
}
