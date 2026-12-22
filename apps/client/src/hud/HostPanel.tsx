// Host controls: every room setting, game flow (start, pause, last hand), bots, and per-player
// tools (kick, make host, chip adjust). Plus the ledger panel anyone can open.
import { useEffect, useMemo, useState } from "react";
import { DEFAULT_SETTINGS, MAX_SEATS, type Settings } from "@poker/protocol";
import { useApp } from "../state/store";
import { useUi } from "../state/ui";
import { fmt } from "../shared/format";

type Field =
  | { key: keyof Settings; label: string; kind: "number"; min?: number; max?: number; hint?: string }
  | { key: keyof Settings; label: string; kind: "bool"; hint?: string }
  | { key: keyof Settings; label: string; kind: "select"; options: [string, string][]; hint?: string }
  | { key: keyof Settings; label: string; kind: "text"; hint?: string };

const SECTIONS: { title: string; fields: Field[] }[] = [
  {
    title: "Table",
    fields: [
      { key: "betting", label: "Betting", kind: "select", options: [["NL", "No limit"], ["PL", "Pot limit"], ["FL", "Fixed limit"]] },
      { key: "smallBlind", label: "Small blind", kind: "number", min: 1 },
      { key: "bigBlind", label: "Big blind", kind: "number", min: 2 },
      { key: "anteType", label: "Ante", kind: "select", options: [["none", "None"], ["each", "Every player"], ["bb", "Big blind ante"]] },
      { key: "ante", label: "Ante size", kind: "number", min: 0 },
      { key: "maxSeats", label: "Seats", kind: "number", min: 2, max: MAX_SEATS },
    ],
  },
  {
    title: "Stacks and rebuys",
    fields: [
      { key: "startingStack", label: "Default buy-in", kind: "number", min: 1 },
      { key: "minBuyIn", label: "Min buy-in", kind: "number", min: 1 },
      { key: "maxBuyIn", label: "Max buy-in", kind: "number", min: 1 },
      { key: "rebuys", label: "Rebuys", kind: "select", options: [["anytime", "Any time"], ["busted", "Only when busted"], ["never", "Never"]] },
      { key: "maxRebuys", label: "Max rebuys", kind: "number", min: 0, hint: "0 = unlimited" },
    ],
  },
  {
    title: "Timing",
    fields: [
      { key: "actionTime", label: "Action timer (s)", kind: "number", min: 5, max: 300 },
      { key: "timeBank", label: "Time bank (s)", kind: "number", min: 0, max: 600 },
      { key: "timeBankRefillHands", label: "Refill bank every N hands", kind: "number", min: 0 },
      { key: "sitOutAfterTimeouts", label: "Sit out after N timeouts", kind: "number", min: 1, max: 10 },
      { key: "nextHandDelay", label: "Pause between hands (s)", kind: "number", min: 2, max: 30 },
    ],
  },
  {
    title: "Room",
    fields: [
      { key: "locked", label: "Lock room (no new joiners)", kind: "bool" },
      { key: "spectatorsAllowed", label: "Allow spectators", kind: "bool" },
      { key: "spectatorCards", label: "Spectators see cards", kind: "select", options: [["none", "Never"], ["after", "After the hand"], ["live", "Live"]] },
      { key: "ledger", label: "Ledger (who owes whom)", kind: "bool" },
      { key: "chipValue", label: "Chip value note", kind: "text", hint: "e.g. 1000 chips = $10" },
    ],
  },
  {
    title: "House rules",
    fields: [
      { key: "allowShowCards", label: "Players may show cards", kind: "bool" },
      { key: "showAllHands", label: "Show every hand at the end", kind: "bool" },
      { key: "rabbitHunt", label: "Finish the board when all fold", kind: "bool" },
      { key: "throwables", label: "Throwables", kind: "bool" },
      { key: "profanityFilter", label: "Profanity filter", kind: "bool" },
    ],
  },
];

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
  if (!open || !view) return null;
  const close = () => useUi.getState().set({ hostOpen: false });
  const host = (op: "start" | "pause" | "resume" | "kick" | "transfer" | "adjust" | "addBot" | "removeBots" | "endHandsAfterThis", id?: string, amount?: number) =>
    send({ t: "host", op, id, amount });
  const set = <K extends keyof Settings>(k: K, v: Settings[K]) => setDraft((d) => ({ ...d, [k]: v }));
  const changed = Object.keys(patch).length;

  return (
    <div className="drawer panel" role="dialog" aria-label="Host controls">
      <div className="drawer-head">
        <h2>Host controls</h2>
        <button className="close-btn" onClick={close} aria-label="Close">
          ✕
        </button>
      </div>
      <div className="drawer-body">
        <section>
          <h3>Game</h3>
          <div className="btn-row">
            {(view.status === "waiting" || view.status === "ended") && (
              <button className="btn primary" onClick={() => host("start")}>
                Start game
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
          <h3>Players</h3>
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
                  {f.label}
                  {f.hint && <small className="muted"> {f.hint}</small>}
                </span>
                {f.kind === "number" && (
                  <input type="number" min={f.min} max={f.max} value={draft[f.key] as number} onChange={(e) => set(f.key, Math.trunc(Number(e.target.value)) as never)} />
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
  if (!open || !view?.ledger) return null;
  const { rows, transfers } = view.ledger;
  return (
    <div className="drawer panel ledger" role="dialog" aria-label="Ledger">
      <div className="drawer-head">
        <h2>Ledger</h2>
        <button className="close-btn" onClick={() => useUi.getState().set({ ledgerOpen: false })} aria-label="Close">
          ✕
        </button>
      </div>
      <div className="drawer-body">
        {view.settings.chipValue && <p className="muted">{view.settings.chipValue}</p>}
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
                <td>{r.name}</td>
                <td>{fmt(r.buyIns)}</td>
                <td>{fmt(r.cashOuts)}</td>
                <td>{fmt(r.onTable)}</td>
                <td>
                  <span className={`net${r.net > 0 ? " pos" : r.net < 0 ? " neg" : ""}`}>
                    {r.net > 0 ? "+" : ""}
                    {fmt(r.net)}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <h3>To settle up</h3>
        {transfers.length === 0 ? (
          <p className="muted">Everyone is square.</p>
        ) : (
          transfers.map((t, i) => (
            <div key={i} className="transfer">
              <b>{t.from}</b>
              <span className="arrow" aria-label="pays">
                →
              </span>
              <b>{t.to}</b>
              <span className="amt">{fmt(t.amount)}</span>
            </div>
          ))
        )}
        <p className="muted small">Chips only. Settle up outside the app.</p>
      </div>
    </div>
  );
}
