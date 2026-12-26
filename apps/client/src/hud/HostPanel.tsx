// Host controls: every room setting, game flow (start, pause, last hand), bots, and per-player
// tools (kick, make host, chip adjust). Plus the ledger panel anyone can open.
import { useEffect, useMemo, useRef, useState } from "react";
import { useClickAway } from "./useClickAway";
import { DEFAULT_SETTINGS, MAX_SEATS, type Settings } from "@poker/protocol";
import { useApp } from "../state/store";
import { useUi } from "../state/ui";
import { fmt, rupees } from "../shared/format";

type Base = { key: keyof Settings; label: string; hint?: string; /** Plain-words explanation behind the ⓘ, for people new to poker. */ help: string };
type Field =
  | (Base & { kind: "number"; min?: number; max?: number; step?: number })
  | (Base & { kind: "bool" })
  | (Base & { kind: "select"; options: [string, string][] })
  | (Base & { kind: "text" });

const SECTIONS: { title: string; fields: Field[] }[] = [
  {
    title: "Table",
    fields: [
      { key: "betting", label: "Betting", kind: "select", options: [["NL", "No limit"], ["PL", "Pot limit"], ["FL", "Fixed limit"]],
        help: "How much a player may bet. No limit: any amount up to everything they have (\"all in\"). Pot limit: at most the size of the pot. Fixed limit: bets come in set steps (one big blind early, two later)." },
      { key: "smallBlind", label: "Small blind", kind: "number", min: 1,
        help: "A small forced bet the player left of the dealer button puts in before the cards are dealt, so every hand has something to play for." },
      { key: "bigBlind", label: "Big blind", kind: "number", min: 2,
        help: "The bigger forced bet (usually twice the small blind) from the next player. It sets the stakes: the minimum bet and raise are one big blind." },
      { key: "anteType", label: "Ante", kind: "select", options: [["none", "None"], ["each", "Every player"], ["bb", "Big blind ante"]],
        help: "An extra small payment into the pot before each hand, to make pots bigger. Every player: everyone pays it. Big blind ante: the big blind pays it for the whole table." },
      { key: "ante", label: "Ante size", kind: "number", min: 0, help: "How many chips the ante is (if the ante above is switched on)." },
      { key: "maxSeats", label: "Seats", kind: "number", min: 2, max: MAX_SEATS, help: "How many seats the table has (2–12). Players are spread evenly round it." },
    ],
  },
  {
    title: "Stacks and rebuys",
    fields: [
      { key: "startingStack", label: "Default buy-in", kind: "number", min: 1, help: "How many chips a player gets by default when they sit down." },
      { key: "minBuyIn", label: "Min buy-in", kind: "number", min: 1, help: "The fewest chips a player may sit down (or rebuy) with." },
      { key: "maxBuyIn", label: "Max buy-in", kind: "number", min: 1, help: "The most chips a player may sit down (or rebuy) with." },
      { key: "rebuys", label: "Rebuys", kind: "select", options: [["anytime", "Any time"], ["busted", "Only when busted"], ["never", "Never"]],
        help: "Whether players can buy more chips. Busted means they have run out of chips." },
      { key: "maxRebuys", label: "Max rebuys", kind: "number", min: 0, hint: "0 = unlimited", help: "How many times each player may buy more chips. 0 means no limit." },
    ],
  },
  {
    title: "Hands",
    fields: [
      { key: "autoNextHand", label: "Deal the next hand by itself", kind: "bool",
        help: "On: a new hand starts by itself after the pause below. Off: the table waits after each hand until the host presses \"Deal next hand\" (good for chatting or explaining a hand)." },
      { key: "nextHandDelay", label: "Pause between hands (s)", kind: "number", min: 2, max: 30,
        help: "Seconds to wait after a hand before the next one is dealt by itself. The game always waits for the end-of-hand show (cards turning up) to finish first." },
      { key: "showAllHands", label: "Show every hand at the end", kind: "bool",
        help: "When a hand ends, everyone's cards turn face up with what they had (\"Pair of Kings\", \"Flush\"), even players who folded. Off: only the hands that had to be shown to decide the winner." },
      { key: "rabbitHunt", label: "\"Show the rest\" button", kind: "bool",
        help: "If everyone folds before all five shared cards are out, anyone at the table can press \"Show the rest\" to turn the missing cards over, one by one, just to see what would have come. It changes nothing: the pot is already won." },
      { key: "autoRabbit", label: "Show the rest by itself", kind: "bool",
        help: "With the button above on: turn the rest of the board over by itself at the end of the hand, without anyone pressing the button." },
      { key: "showHandStrength", label: "Show each player their hand", kind: "bool",
        help: "Every player sees, under their own cards, the best hand they hold right now (\"High card\", \"Pair\", \"Two Pair\", \"Flush\"...), updated as the shared cards come. Players only ever see their own; it's a big help for beginners." },
      { key: "allowShowCards", label: "Players may show cards", kind: "bool", help: "After a hand, a player may choose to turn up their own cards for everyone (\"Show cards\" button)." },
    ],
  },
  {
    title: "Timing",
    fields: [
      { key: "actionTime", label: "Action timer (s)", kind: "number", min: 5, max: 300,
        help: "How many seconds a player has to act on their turn. The ring round their picture counts down." },
      { key: "timeBank", label: "Time bank (s)", kind: "number", min: 0, max: 600,
        help: "Extra thinking time for hard decisions. 0 (the default): when the action timer runs out, the player is checked (if free) or folded at once. Above 0: that reserve is used first (the ring turns green and refills), then they are checked or folded." },
      { key: "timeBankRefillHands", label: "Refill bank every N hands", kind: "number", min: 0, help: "Every this many hands, everyone's time bank is topped back up. 0 means never." },
      { key: "sitOutAfterTimeouts", label: "Sit out after N timeouts", kind: "number", min: 1, max: 10,
        help: "If a player lets the timer run out this many times in a row, they are sat out (skipped) until they press \"I'm back\"." },
    ],
  },
  {
    title: "Room",
    fields: [
      { key: "locked", label: "Lock room (no new joiners)", kind: "bool", help: "Nobody new can join with the link while this is on. People already here stay." },
      { key: "spectatorsAllowed", label: "Allow spectators", kind: "bool", help: "People can join to watch without taking a seat." },
      { key: "spectatorCards", label: "Spectators see cards", kind: "select", options: [["none", "Never"], ["after", "After the hand"], ["live", "Live"]],
        help: "Whether watchers can see players' hidden cards: never, once each hand is over, or live while it's played (only fair if the watchers aren't helping anyone)." },
      { key: "ledger", label: "Ledger (who owes whom)", kind: "bool", help: "Keeps score of chips bought and won, and works out who would pay whom to settle up. Play chips only: nothing is paid in the app." },
      { key: "rupeesPerChip", label: "1 chip = ₹", kind: "number", min: 0.001, step: 0.1, help: "What one chip is worth in the ledger, in rupees. 1 means a 1,000-chip buy-in is ₹1,000; 0.1 means it is ₹100. You can change it any time and the whole ledger follows. Nothing is paid in the app." },
    ],
  },
  {
    title: "House rules",
    fields: [
      { key: "throwables", label: "Throwables", kind: "bool", help: "Players can throw fun things (tomatoes, eggs, pies, poop, bombs, roses...) at each other's seats." },
      { key: "throwCooldown", label: "Wait between throws (s)", kind: "number", min: 0, max: 600, help: "How many seconds each player must wait before throwing again. 0 means no limit." },
      { key: "emoteCooldown", label: "Wait between emotes (s)", kind: "number", min: 0, max: 600, help: "How many seconds each player must wait before sending another emote. 0 means no limit." },
      { key: "profanityFilter", label: "Profanity filter", kind: "bool", help: "Hides rude words in chat and names." },
    ],
  },
];

/** The ⓘ next to a control: explains it on hover, focus or click (a tap on phones). */
export function Help({ text }: { text: string }) {
  return (
    <span
      className="help"
      tabIndex={0}
      role="button"
      aria-label={text}
      // Inside a <label>: don't let the click flip the checkbox or focus the input.
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        (e.currentTarget as HTMLElement).focus();
      }}
    >
      i<span className="help-tip" role="tooltip">{text}</span>
    </span>
  );
}

export function HostPanel() {
  const view = useApp((s) => s.view);
  const send = useApp((s) => s.send);
  const open = useUi((s) => s.hostOpen);
  const [draft, setDraft] = useState<Settings>(view?.settings ?? DEFAULT_SETTINGS);
  const [adjust, setAdjust] = useState<Record<string, string>>({});
  useEffect(() => {
    if (open && view) setDraft(view.settings);
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  const patch = useMemo(() => {
    if (!view) return {};
    const p: Partial<Settings> = {};
    for (const k of Object.keys(draft) as (keyof Settings)[]) if (draft[k] !== view.settings[k]) (p as Record<string, unknown>)[k] = draft[k];
    return p;
  }, [draft, view]);
  // A click outside closes the drawer, unless there are settings not applied yet (they would be lost).
  // Top-bar buttons and dialogs opened from the drawer don't count as outside.
  const box = useRef<HTMLDivElement>(null);
  useClickAway(box, open && Object.keys(patch).length === 0, () => useUi.getState().set({ hostOpen: false }), ".topbar, .modal-back");
  if (!open || !view) return null;
  const close = () => useUi.getState().set({ hostOpen: false });
  const host = (op: "start" | "pause" | "resume" | "kick" | "transfer" | "adjust" | "addBot" | "removeBots" | "endHandsAfterThis" | "nextHand" | "shuffleSeats", id?: string, amount?: number) =>
    send({ t: "host", op, id, amount });
  const set = <K extends keyof Settings>(k: K, v: Settings[K]) => setDraft((d) => ({ ...d, [k]: v }));
  const changed = Object.keys(patch).length;

  return (
    <div className="drawer panel" role="dialog" aria-label="Host controls" ref={box}>
      <div className="drawer-head">
        <h2>Host controls</h2>
        <button className="close-btn" onClick={close} aria-label="Close">
          ✕
        </button>
      </div>
      <div className="drawer-body">
        <section>
          <h3>
            Game{" "}
            <Help text="Start game deals the first hand. Pause stops the game (timers too) until you resume. Last hand finishes the current hand and then ends the game. Deal next hand appears when hands aren't dealt by themselves. Shuffle seats puts everyone seated in a random order (between hands). Bots are computer players to fill seats or practise against." />
          </h3>
          <div className="btn-row">
            {view.awaitingNext && (
              <button className="btn primary" onClick={() => host("nextHand")}>
                Deal next hand
              </button>
            )}
            {(view.status === "waiting" || view.status === "ended") && (
              <button className="btn primary" onClick={() => host("start")}>
                Start game
              </button>
            )}
            {(!view.hand || view.hand.complete) && (
              <button className="btn" title="Seat everyone in a random order" onClick={() => host("shuffleSeats")}>
                Shuffle seats
              </button>
            )}
            {view.status === "playing" && (
              <button className="btn" onClick={() => host("pause")}>
                Pause
              </button>
            )}
            {view.status === "paused" && (
              <button className="btn primary" onClick={() => host("resume")}>
                Resume
              </button>
            )}
            {view.status === "playing" && (
              <button className={`btn${view.endAfterThisHand ? " on" : ""}`} onClick={() => host("endHandsAfterThis")}>
                {view.endAfterThisHand ? "Cancel last hand" : "Last hand"}
              </button>
            )}
          </div>
          <div className="btn-row">
            <button className="btn" onClick={() => host("addBot")}>
              Add bot
            </button>
            <button className="btn" onClick={() => host("removeBots")}>
              Remove bots
            </button>
          </div>
        </section>
        <section>
          <h3>
            Players{" "}
            <Help text="Everyone in the room. ♛ makes that player the host (they get these controls). Kick removes them from the room. The chip box adds or takes away chips from their stack (it's recorded in the ledger)." />
          </h3>
          {view.members
            .filter((m) => !m.isBot || m.seat !== null)
            .map((m) => (
              // Two lines, never wrapping at 1280: name + seat/stack on the left, compact tools on the right.
              <div key={m.id} className="player-row">
                <span className={`dot${m.connected ? " on" : ""}`} title={m.connected ? "Online" : "Away"} />
                <span className="pname">
                  <span className="pname-name">
                    {m.name}
                    {m.isHost && <span className="crown"> ♛</span>}
                  </span>
                  <span className="pname-meta">{m.seat !== null ? `Seat ${m.seat + 1} · ${fmt(m.stack)}` : m.isBot ? "Bot" : "Watching"}</span>
                </span>
                <span className="row-tools">
                  {m.seat !== null && (
                    <span className="adjust">
                      <input
                        type="number"
                        placeholder="± chips"
                        aria-label={`Adjust ${m.name}'s chips`}
                        value={adjust[m.id] ?? ""}
                        onChange={(e) => setAdjust((a) => ({ ...a, [m.id]: e.target.value }))}
                      />
                      <button
                        className="btn small"
                        title="Add or remove chips"
                        onClick={() => {
                          const n = Math.trunc(Number(adjust[m.id]));
                          if (n) host("adjust", m.id, n);
                          setAdjust((a) => ({ ...a, [m.id]: "" }));
                        }}
                      >
                        Adjust
                      </button>
                    </span>
                  )}
                  {!m.isHost && !m.isBot && (
                    <button className="btn small" title="Make host" aria-label="Make host" onClick={() => host("transfer", m.id)}>
                      ♛
                    </button>
                  )}
                  {!m.isHost && (
                    <button className="btn small danger" onClick={() => confirm(`Kick ${m.name}?`) && host("kick", m.id)}>
                      Kick
                    </button>
                  )}
                </span>
              </div>
            ))}
        </section>
        {SECTIONS.map((sec) => (
          <section key={sec.title}>
            <h3>{sec.title}</h3>
            {sec.fields.map((f) => (
              <label key={f.key} className="field">
                <span>
                  {f.label} <Help text={f.help} />
                  {f.hint && <small className="muted"> {f.hint}</small>}
                </span>
                {f.kind === "number" && (
                  <input
                    type="number"
                    min={f.min}
                    max={f.max}
                    step={f.step}
                    value={draft[f.key] as number}
                    onChange={(e) => set(f.key, (f.step ? Number(e.target.value) : Math.trunc(Number(e.target.value))) as never)}
                  />
                )}
                {f.kind === "bool" && <input type="checkbox" checked={draft[f.key] as boolean} onChange={(e) => set(f.key, e.target.checked as never)} />}
                {f.kind === "select" && (
                  <select value={draft[f.key] as string} onChange={(e) => set(f.key, e.target.value as never)}>
                    {f.options.map(([v, l]) => (
                      <option key={v} value={v}>
                        {l}
                      </option>
                    ))}
                  </select>
                )}
                {f.kind === "text" && <input type="text" maxLength={40} value={draft[f.key] as string} onChange={(e) => set(f.key, e.target.value as never)} />}
              </label>
            ))}
          </section>
        ))}
      </div>
      <div className="drawer-foot">
        <span className="muted">{changed ? `${changed} change${changed > 1 ? "s" : ""}` : "No changes"} · blinds apply from the next hand</span>
        <button className="btn primary" disabled={!changed} onClick={() => send({ t: "settings", patch })}>
          Apply
        </button>
      </div>
    </div>
  );
}

export function LedgerPanel() {
  const view = useApp((s) => s.view);
  const open = useUi((s) => s.ledgerOpen);
  const box = useRef<HTMLDivElement>(null);
  useClickAway(box, open, () => useUi.getState().set({ ledgerOpen: false }), ".topbar, .modal-back");
  if (!open || !view?.ledger) return null;
  const { rows, transfers } = view.ledger;
  const rate = view.settings.rupeesPerChip;
  const rs = (chips: number) => rupees(chips, rate);
  return (
    <div className="drawer panel ledger" role="dialog" aria-label="Ledger" ref={box}>
      <div className="drawer-head">
        <h2>Ledger</h2>
        <button className="close-btn" onClick={() => useUi.getState().set({ ledgerOpen: false })} aria-label="Close">
          ✕
        </button>
      </div>
      <div className="drawer-body">
        <p className="muted small">1 chip = ₹{rate}</p>
        <table className="ledger-table">
          <thead>
            <tr>
              <th>Player</th>
              <th>Bought in</th>
              <th>Cashed out</th>
              <th>On table</th>
              <th>Net</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.memberId}>
                <td title={r.name}>{r.name}</td>
                <td>{rs(r.buyIns)}</td>
                <td>{rs(r.cashOuts)}</td>
                <td>{rs(r.onTable)}</td>
                <td>
                  <span className={`net${r.net > 0 ? " pos" : r.net < 0 ? " neg" : ""}`}>
                    {r.net > 0 ? "+" : ""}
                    {rs(r.net)}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <h3>Who pays whom</h3>
        {transfers.length === 0 ? (
          <p className="muted">Everyone is square.</p>
        ) : (
          transfers.map((t, i) => (
            <div key={i} className="transfer">
              <b>{t.from}</b>
              <span className="arrow">pays</span>
              <b>{t.to}</b>
              <span className="amt">{rs(t.amount)}</span>
            </div>
          ))
        )}
        <p className="muted small">As if the game stopped now. Settle up outside the app.</p>
      </div>
    </div>
  );
}
