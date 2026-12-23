// The stage that matches the server's view exactly. Pure. Keeps cosmetic fields (moods, labels)
// and, within the same hand, cards the stage already knows.
import type { RoomView } from "@poker/protocol";
import { emptySeat, MAX_SEATS, type Stage, type StageSeat } from "../state/stage";

export function stageFromView(st: Stage, v: RoomView): Partial<Stage> {
  const hand = v.hand;
  const sameHand = st.handNo === v.handNo;
  const seats: StageSeat[] = [];
  for (let i = 0; i < MAX_SEATS; i++) {
    const cur = st.seats[i] ?? emptySeat(i);
    const memberId = v.seats[i] ?? null;
    const m = v.members.find((x) => x.id === memberId);
    const hp = hand?.players.find((p) => p.seat === i);
    if (hand && hp && memberId) {
      const after = v.shown.find((x) => x.seat === i) ?? null;
      const shown = hand.revealed.find((r) => r.seat === i)?.hole ?? after?.hole ?? null;
      seats.push({
        ...cur,
        memberId,
        // Once the hand is over the member's live stack is the truth (it includes rebuys).
        stack: hand.complete ? (m?.stack ?? hp.stack) : hp.stack,
        bet: hand.complete ? 0 : hp.committed,
        inHand: true,
        folded: hp.folded,
        allIn: hp.allIn,
        dealt: 2,
        hole: hp.hole ?? shown ?? (sameHand ? cur.hole : null),
        handName: hand.revealed.find((r) => r.seat === i)?.handName ?? after?.handName ?? (sameHand ? cur.handName : null),
        shown: !!after,
      });
    } else {
      seats.push({ ...emptySeat(i), memberId, stack: m?.stack ?? 0, mood: cur.mood, moodAt: cur.moodAt, action: memberId === cur.memberId ? cur.action : null });
    }
  }
  return {
    handNo: v.handNo,
    button: hand?.button ?? null,
    board: hand ? [...hand.board, ...(hand.complete ? (v.rabbit ?? []) : [])] : [],
    pot: hand && !hand.complete ? hand.pot.collected : 0,
    seats,
    // Board drama is over once the batch has played: every card lies where the server says.
    flopPile: false,
    squeeze: null,
    crack: null,
    // A finished hand is looked at from above (Y12); one still being played is not.
    ...(sameHand ? {} : { highlight: [], banner: null, award: null, overview: !!hand?.complete }),
  };
}
