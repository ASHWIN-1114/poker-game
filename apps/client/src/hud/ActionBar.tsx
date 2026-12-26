// Your action bar: Fold / Check-Call / Raise with pot presets, slider and keyboard
// (F fold, C check/call, R raise, ↑↓ size, Enter confirm). Pre-actions while you wait.
import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { play } from "../audio/sfx";
import { useApp } from "../state/store";
import { useStage } from "../state/stage";
import { useUi } from "../state/ui";
import { CountUp } from "../shared/CountUp";
import { preActionsFor, resolvePreAction, type PreAction } from "../shared/preAction";

const PRE_LABEL: Record<PreAction, string> = { fold: "Fold", check: "Check", callAny: "Call any" };
/** Clicks this soon after the buttons appear (or change street) were aimed at what was there before. */
const CLICK_GUARD_MS = 350;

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
  /** What you would have to put in to stay, as things stand. */
  const toCall = hand && meInHand ? Math.max(0, hand.currentBet - meInHand.committed) : 0;
  const buttonsAt = useRef(0);
  const [raiseTo, setRaiseTo] = useState(0);
  // What's typed in the amount box; only clamped to min/max on Enter or blur, so "150" can be typed past a min of 20.
  const [draft, setDraft] = useState<string | null>(null);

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
    const action = resolvePreAction(preAction, legal.canCheck);
    if (action) send({ t: "act", handNo: view.handNo, action });
  }, [myTurn]); // eslint-disable-line react-hooks/exhaustive-deps

  // Someone bet: a ticked Check is off at once, so you can choose again before your turn.
  useEffect(() => {
    if (toCall > 0 && preAction === "check") useUi.getState().set({ preAction: null });
  }, [toCall, preAction]);

  useEffect(() => {
    buttonsAt.current = performance.now();
  }, [myTurn, hand?.street, view?.handNo]);

  // Clear pre-actions at the end of a hand.
  useEffect(() => {
    useUi.getState().set({ preAction: null });
  }, [view?.handNo]);

  const act = (action: { type: "fold" } | { type: "check" } | { type: "call" } | { type: "raise"; to: number }) => {
    if (!view) return;
    play("click");
    send({ t: "act", handNo: view.handNo, action });
  };
  const click: typeof act = (action) => {
    if (performance.now() - buttonsAt.current >= CLICK_GUARD_MS) act(action);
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
    const toggle = (p: PreAction) => {
      play("tick");
      useUi.getState().set({ preAction: preAction === p ? null : p });
    };
    return (
      <div className="action-bar pre">
        {preActionsFor(toCall).map((p) => (
          <label key={p} className={`pre-btn${preAction === p ? " on" : ""}`}>
            <input type="checkbox" checked={preAction === p} onChange={() => toggle(p)} />
            <span className="pre-box" aria-hidden />
            {PRE_LABEL[p]}
          </label>
        ))}
      </div>
    );
  }

  const l = legal!;
  const isAllIn = raiseTo >= l.maxTo;
  const fixed = l.minTo === l.maxTo;
  // How far the slider is filled, for the gold part of its track.
  const fill = fixed ? 100 : ((raiseTo - l.minTo) / (l.maxTo - l.minTo)) * 100;
  const pick = (to: number) => {
    if (to !== raiseTo) play("tick");
    setDraft(null);
    setRaiseTo(to);
  };
  const step = Math.max(1, view.settings.bigBlind);
  const clampTo = (v: number) => Math.max(l.minTo, Math.min(l.maxTo, Math.round(v)));
  /** Applies the typed amount (clamped); returns it. */
  const commitDraft = () => {
    const typed = draft === null ? raiseTo : clampTo(Number(draft.replace(/[^0-9]/g, "")) || l.minTo);
    setDraft(null);
    setRaiseTo(typed);
    return typed;
  };
  return (
    <div className="action-bar mine">
      {l.canRaise && !fixed && (
        <div className="raise-row">
          <div className="presets">
            {presets.map((p) => (
              <button key={p.label} className={`preset${raiseTo === p.to ? " on" : ""}`} onClick={() => pick(p.to)}>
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
            style={{ "--fill": `${fill}%` } as CSSProperties}
            aria-label="Raise size (arrow keys)"
            onChange={(e) => setRaiseTo(Number(e.target.value))}
          />
          <div className="raise-amount">
            <button className="step" aria-label="Less" disabled={raiseTo <= l.minTo} onClick={() => pick(clampTo(raiseTo - step))}>
              −
            </button>
            <input
              className="raise-input"
              type="text"
              inputMode="numeric"
              value={draft ?? String(raiseTo)}
              aria-label="Raise to (type an amount, Enter to raise)"
              onFocus={(e) => e.target.select()}
              onChange={(e) => {
                const text = e.target.value.replace(/[^0-9]/g, "").slice(0, 9);
                setDraft(text);
                const n = Number(text);
                if (text && n >= l.minTo && n <= l.maxTo) setRaiseTo(n);
              }}
              onBlur={commitDraft}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  act({ type: "raise", to: commitDraft() });
                } else if (e.key === "Escape") {
                  setDraft(null);
                  (e.target as HTMLInputElement).blur();
                }
              }}
            />
            <button className="step" aria-label="More" disabled={raiseTo >= l.maxTo} onClick={() => pick(clampTo(raiseTo + step))}>
              +
            </button>
          </div>
        </div>
      )}
      <div className={`main-row${String(l.callAmount).length + String(l.maxTo).length >= 8 ? " tight" : ""}`}>
        {l.canFold && !l.canCheck && (
          <button className="act fold" onClick={() => click({ type: "fold" })}>
            <span className="act-label">Fold</span>
            <kbd>F</kbd>
          </button>
        )}
        {l.canCheck ? (
          <button className="act check" onClick={() => click({ type: "check" })}>
            <span className="act-label">Check</span>
            <kbd>C</kbd>
          </button>
        ) : (
          <button className="act call" onClick={() => click({ type: "call" })}>
            <span className="act-label">Call</span>
            <CountUp className="act-amt" value={l.callAmount} duration={300} />
            <kbd>C</kbd>
          </button>
        )}
        {l.canRaise && (
          <button className={`act raise${isAllIn ? " allin" : ""}`} onClick={() => click({ type: "raise", to: raiseTo })}>
            <span className="act-label">{isAllIn ? "All in" : l.isBet ? "Bet" : "Raise to"}</span>
            <CountUp className="act-amt" value={raiseTo} duration={160} />
            <kbd>R</kbd>
          </button>
        )}
      </div>
    </div>
  );
}
