// Pre-moves: what you tick while waiting for your turn. Each one does exactly what it says and nothing else.
export type PreAction = "fold" | "check" | "callAny";

/** Fold and Call any always; Check only while there is nothing to call (the small blind facing the big blind can't). */
export const preActionsFor = (toCall: number): PreAction[] => (toCall > 0 ? ["fold", "callAny"] : ["fold", "check", "callAny"]);

/** What a ticked pre-move does when your turn comes; null = nothing, you decide (someone bet after you ticked Check). */
export function resolvePreAction(pre: PreAction, canCheck: boolean): { type: "fold" | "check" | "call" } | null {
  if (pre === "fold") return { type: "fold" };
  if (canCheck) return { type: "check" };
  return pre === "callAny" ? { type: "call" } : null;
}
