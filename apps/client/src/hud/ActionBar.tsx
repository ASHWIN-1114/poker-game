// Your action bar: Fold / Check-Call / Raise with pot presets, slider and keyboard
// (F fold, C check/call, R raise, ↑↓ size, Enter confirm). Pre-actions while you wait.
import { useEffect, useMemo, useState } from "react";
import { play } from "../audio/sfx";
import { useApp } from "../state/store";
import { useStage } from "../state/stage";
import { useUi } from "../state/ui";
import { fmt } from "../shared/format";

const typing = (e: KeyboardEvent) => e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement;

export function ActionBar() {
  const view = useApp((s) => s.view);
  const send = useApp((s) => s.send);
  const preAction = useUi((s) => s.preAction);
  const me = view?.members.find((m) => m.id === view.you) ?? null;
  const hand = view?.hand ?? null;
  const legal = hand?.legal ?? null;
  // Wait until the table shows this hand too: the director can run a beat behind the server, and
  // your buttons must never appear under the last hand's result (plan 2.5).
  // ...and until your two cards have landed (a 12-seat deal takes about 2 s).
  const shownHand = useStage((s) => s.handNo);
  const myCardsShown = useStage((s) => me?.seat != null && (s.seats[me.seat]?.dealt ?? 0) >= 2);
  const myTurn = !!legal && me?.seat === legal.seat && !hand?.complete && shownHand === view?.handNo && myCardsShown;
  const meInHand = hand?.players.find((p) => p.seat === me?.seat) ?? null;
  const [raiseTo, setRaiseTo] = useState(0);

  const presets = useMemo(() => {
    if (!legal || !hand || !meInHand) return [];
    const potAfterCall = hand.pot.total + legal.callAmount;
    const base = meInHand.committed + legal.callAmount;
    const clamp = (v: number) => Math.max(legal.minTo, Math.min(legal.maxTo, Math.round(v)));
    const list = [
      { label: "Min", to: legal.minTo },
      { label: "½ pot", to: clamp(base + potAfterCall / 2) },
      { label: "⅔ pot", to: clamp(base + (potAfterCall * 2) / 3) },
      { label: "Pot", to: clamp(base + potAfterCall) },
      { label: "All in", to: legal.maxTo },
    ];
    return list.filter((p, i) => i === 0 || p.to !== list[i - 1].to || p.label === "All in");
  }, [legal, hand, meInHand]);

  // Reset the raise size whenever it becomes our turn.
  useEffect(() => {
    if (myTurn && legal) setRaiseTo(legal.minTo);
  }, [myTurn, legal?.minTo, hand?.street]); // eslint-disable-line react-hooks/exhaustive-deps

  // Pre-actions fire as soon as it is our turn.
  useEffect(() => {
    if (!myTurn || !legal || !preAction || !view) return;
    useUi.getState().set({ preAction: null });
    if (preAction === "checkFold") send({ t: "act", handNo: view.handNo, action: legal.canCheck ? { type: "check" } : { type: "fold" } });
    if (preAction === "callAny") send({ t: "act", handNo: view.handNo, action: legal.canCheck ? { type: "check" } : { type: "call" } });
  }, [myTurn]); // eslint-disable-line react-hooks/exhaustive-deps

  // Clear pre-actions at the end of a hand.
  useEffect(() => {
    useUi.getState().set({ preAction: null });
  }, [view?.handNo]);

  const act = (action: { type: "fold" } | { type: "check" } | { type: "call" } | { type: "raise"; to: number }) => {
    if (!view) return;
    play("click");
    send({ t: "act", handNo: view.handNo, action });
  };

  useEffect(() => {
    if (!myTurn || !legal) return;
    const step = Math.max(1, view?.settings.bigBlind ?? 1);
    const onKey = (e: KeyboardEvent) => {
      if (typing(e) || e.repeat) return;
      const k = e.key.toLowerCase();
      if (k === "f" && legal.canFold && !legal.canCheck) act({ type: "fold" });
      else if (k === "c") act(legal.canCheck ? { type: "check" } : { type: "call" });
      else if ((k === "r" || k === "enter") && legal.canRaise) act({ type: "raise", to: raiseTo });
      else if (k === "arrowup") setRaiseTo((v) => Math.min(legal.maxTo, v + step));
      else if (k === "arrowdown") setRaiseTo((v) => Math.max(legal.minTo, v - step));
      else return;
      e.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }); // re-bind each render so raiseTo is current

  if (!view || !hand || hand.complete || !meInHand || meInHand.folded || meInHand.allIn) return null;

  if (!myTurn) {
    const toggle = (p: "checkFold" | "callAny") => useUi.getState().set({ preAction: preAction === p ? null : p });
    return (
      <div className="action-bar pre">
        <label className={`pre-btn${preAction === "checkFold" ? " on" : ""}`}>
          <input type="checkbox" checked={preAction === "checkFold"} onChange={() => toggle("checkFold")} /> Check / Fold
        </label>
        <label className={`pre-btn${preAction === "callAny" ? " on" : ""}`}>
          <input type="checkbox" checked={preAction === "callAny"} onChange={() => toggle("callAny")} /> Call any
        </label>
      </div>
    );
  }

  const l = legal!;
  const isAllIn = raiseTo >= l.maxTo;
  const fixed = l.minTo === l.maxTo;
  return (
    <div className="action-bar mine">
      {l.canRaise && !fixed && (
        <div className="raise-row">
          <div className="presets">
            {presets.map((p) => (
              <button key={p.label} className={`preset${raiseTo === p.to ? " on" : ""}`} onClick={() => setRaiseTo(p.to)}>
                {p.label}
              </button>
            ))}
          </div>
          <input
            className="slider"
            type="range"
            min={l.minTo}
            max={l.maxTo}
            step={1}
            value={raiseTo}
            onChange={(e) => setRaiseTo(Number(e.target.value))}
          />
          <input
            className="raise-input"
            type="number"
            min={l.minTo}
            max={l.maxTo}
            value={raiseTo}
            onChange={(e) => setRaiseTo(Math.max(l.minTo, Math.min(l.maxTo, Number(e.target.value) || l.minTo)))}
          />
        </div>
      )}
      <div className="main-row">
        {l.canFold && !l.canCheck && (
          <button className="act fold" onClick={() => act({ type: "fold" })}>
            Fold <kbd>F</kbd>
          </button>
        )}
        {l.canCheck ? (
          <button className="act check" onClick={() => act({ type: "check" })}>
            Check <kbd>C</kbd>
          </button>
        ) : (
          <button className="act call" onClick={() => act({ type: "call" })}>
            Call {fmt(l.callAmount)} <kbd>C</kbd>
          </button>
        )}
        {l.canRaise && (
          <button className={`act raise${isAllIn ? " allin" : ""}`} onClick={() => act({ type: "raise", to: raiseTo })}>
            {isAllIn ? "All in" : l.isBet ? "Bet" : "Raise to"} {fmt(raiseTo)} <kbd>R</kbd>
          </button>
        )}
      </div>
    </div>
  );
}
