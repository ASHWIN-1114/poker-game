// The vertical slice (`?slice`, plan 1.6): a fixed moment of a hand for judging the look. Five
// mascots are seated with cards; the board is out, there is a pot and two bets.
// Written by the director like any other stage, so the table pieces draw it exactly as in a game.
import { SLICE } from "../shared/slice";
import { emptySeat, MAX_SEATS, useStage } from "../state/stage";

export function stageSlice() {
  const seats = Array.from({ length: MAX_SEATS }, (_, i) => emptySeat(i));
  SLICE.seats.forEach((seat, i) => {
    seats[seat] = { ...seats[seat], memberId: `slice-${i}`, stack: 4200 - i * 600, inHand: i !== 3, dealt: i !== 3 ? 2 : 0, bet: i === 1 ? 200 : i === 4 ? 200 : 0 };
  });
  useStage.setState({ handNo: 1, button: 3, board: ["Ah", "Kd", "7c", "7s", "Qh"], pot: 1250, seats, highlight: [], banner: null, award: null });
}
