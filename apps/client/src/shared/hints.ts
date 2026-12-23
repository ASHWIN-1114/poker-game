// First-time hints (P.5): each one shows once per device, the first time its moment comes up.
// Pure: the HUD passes in plain facts about the table and the hints already seen.

export type HintId = "turn" | "watch" | "chat";

export const HINTS: Record<HintId, string> = {
  turn: "Your turn! Keys: F fold · C check or call · R raise · ↑ ↓ size",
  watch: "Watching this hand. Tap a glowing + seat to play the next one",
  chat: "Press Enter to chat · number keys send emotes",
};

export interface HintFacts {
  myTurn: boolean;
  seated: boolean;
  /** A hand is being played (not the waiting room). */
  handLive: boolean;
  freeSeat: boolean;
  /** Hands finished since you sat down this visit. */
  handsPlayed: number;
}

/** The one hint to show now, or null. The most urgent wins; one at a time. */
export function nextHint(f: HintFacts, seen: ReadonlySet<HintId>): HintId | null {
  if (f.myTurn && !seen.has("turn")) return "turn";
  if (!f.seated && f.handLive && f.freeSeat && !seen.has("watch")) return "watch";
  if (f.seated && !f.myTurn && f.handsPlayed >= 1 && !seen.has("chat")) return "chat";
  return null;
}
