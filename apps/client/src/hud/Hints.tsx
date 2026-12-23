// First-time hints (P.5): a longer toast the first time each moment comes up; seen ones are saved on
// this device. Also says when the host role passes to you (decision 78).
import { useEffect, useRef, useState } from "react";
import { useApp } from "../state/store";
import { HINTS, nextHint, type HintId } from "../shared/hints";

const KEY = "vr:hints";
const load = (): Set<HintId> => {
  try {
    return new Set(JSON.parse(localStorage.getItem(KEY) ?? "[]"));
  } catch {
    return new Set();
  }
};

export function Hints() {
  const view = useApp((s) => s.view);
  const [seen, setSeen] = useState(load);
  const hands = useRef({ sat: false, from: 0 });
  const wasHost = useRef<boolean | null>(null);

  const me = view?.members.find((m) => m.id === view.you);
  const seated = me?.seat != null;
  const handNo = view?.handNo ?? 0;
  if (seated && !hands.current.sat) hands.current = { sat: true, from: handNo };
  if (!seated) hands.current.sat = false;
  const live = !!view?.hand && !view.hand.complete;
  const hint = view
    ? nextHint(
        {
          myTurn: seated && view.turn?.seat === me!.seat,
          seated,
          handLive: live,
          freeSeat: view.seats.some((id, i) => !id && i < view.settings.maxSeats),
          handsPlayed: Math.max(0, handNo - hands.current.from - (live ? 1 : 0)),
        },
        seen,
      )
    : null;

  useEffect(() => {
    if (!hint) return;
    useApp.getState().toast(HINTS[hint], "hint", hint === "chat" ? "dock" : undefined);
    const next = new Set(seen).add(hint);
    localStorage.setItem(KEY, JSON.stringify([...next]));
    setSeen(next);
  }, [hint, seen]);

  // Becoming host mid-game (handover or a transfer): say where the controls are.
  const isHost = !!me?.isHost;
  useEffect(() => {
    if (!view) return;
    if (wasHost.current === false && isHost) useApp.getState().toast("You're the host now: the Host button has the controls", "hint");
    wasHost.current = isHost;
  }, [isHost, view]);
  return null;
}
