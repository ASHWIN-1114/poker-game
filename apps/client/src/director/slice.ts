// The vertical slice (`?slice`, plan 1.6): a fixed moment of a hand for judging the look. Two
// seats are taken by the two character candidates; the board is out, there is a pot and a bet.
// Written by the director like any other stage, so the table pieces draw it exactly as in a game.
import { SLICE } from "../shared/slice";
import { emptySeat, MAX_SEATS, useStage } from "../state/stage";

export function stageSlice() {
  const seats = Array.from({ length: MAX_SEATS }, (_, i) => emptySeat(i));
  SLICE.candidates.forEach((seat, i) => {
    seats[seat] = { ...seats[seat], memberId: `slice-${i}`, stack: 4200 - i * 900, inHand: true, dealt: 2, bet: i === 0 ? 200 : 0 };
  });
  useStage.setState({ handNo: 1, button: 3, board: ["Ah", "Kd", "7c", "7s", "Qh"], pot: 1250, seats, highlight: [], banner: null, award: null });
}
