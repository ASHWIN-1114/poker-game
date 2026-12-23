// How hard the big moments hit (J.3, J.4): the camera push for an all-in shove and for the river.
// Pure, from pot sizes in big blinds (potWeight: 1 bb → 0, 10 bb → ~0.43, 100 bb → ~0.87, 200+ → 1).
import { potWeight } from "../audio/mixer";

/** An all-in always pushes in; a bigger shove pushes further (0.6 .. 1). */
export const shovePush = (amount: number, bigBlind: number) => 0.6 + 0.4 * potWeight(amount, bigBlind);

/**
 * The river: an all-in runout always gets the full push (and the squeeze); otherwise only a pot
 * past ~25 bb pushes in, harder as it grows (0, or 0.4 .. 1).
 */
export function riverPush(pot: number, bigBlind: number, runout: boolean) {
  if (runout) return 1;
  const w = potWeight(pot, bigBlind);
  return w < 0.6 ? 0 : 0.4 + (0.6 * (w - 0.6)) / 0.4;
}
