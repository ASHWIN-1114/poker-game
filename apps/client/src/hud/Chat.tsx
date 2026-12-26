// Chat and emotes, both collapsed to round buttons: chat beside the action bar, emotes in the bottom-left
// corner, far from Check / Call (F42: an emote click landed on them when the turn came). Chat: Enter opens it, Enter sends, Escape closes; messages also
// appear as bubbles over the seats. Emotes: keys 1–9 and 0 (the first ten) work without opening the tray.
import { useEffect, useRef, useState } from "react";
import { cooldownMs, EMOTES, THROWABLES } from "@poker/protocol";
import { banter } from "../shared/banter";
import { EmoteArt } from "../shared/EmoteArt";
import { EMOTE_LABEL, SHOWSTOPPERS, THROW_ICON, type Emote, type Throwable } from "../shared/emotes";
import { useClickAway } from "./useClickAway";
import { useApp } from "../state/store";
import { useUi } from "../state/ui";

export function Chat() {
  const chat = useApp((s) => s.chat);
  const you = useApp((s) => s.you);
  const send = useApp((s) => s.send);
  const members = useApp((s) => s.view?.members);
  const tip = useApp((s) => s.toasts.find((t) => t.at === "dock"));
  const [text, setText] = useState("");
  const [open, setOpen] = useState(false);
  const [seen, setSeen] = useState(0);
  const [quip] = useState(() => banter("chat"));
  const input = useRef<HTMLInputElement>(null);
  const log = useRef<HTMLDivElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const lastId = chat.at(-1)?.id ?? 0;
  const unread = open ? 0 : chat.filter((c) => c.id > seen && c.from !== you).length;

  useEffect(() => {
    if (open) setSeen(lastId);
    log.current?.scrollTo({ top: log.current.scrollHeight });
  }, [open, lastId]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Enter" && document.activeElement !== input.current && !(e.target instanceof HTMLInputElement)) {
        setOpen(true);
        setTimeout(() => input.current?.focus());
        e.preventDefault();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const close = () => {
    setOpen(false);
    input.current?.blur();
  };
  useClickAway(box, open, close);
  const submit = () => {
    const t = text.trim();
    if (t) send({ t: "chat", text: t.slice(0, 140) });
    setText("");
    close();
  };

  return (
    <div className="dock" ref={box}>
      <button className={`dock-btn${open ? " on" : ""}`} onClick={() => (open ? close() : setOpen(true))} title="Chat (Enter)">
        💬
        {unread > 0 && <span className="dock-count">{Math.min(unread, 9)}</span>}
      </button>
      {tip && !open && (
        <div className={`dock-pop dock-tip toast hint${tip.out ? " out" : ""}`} role="status">
          {tip.text}
        </div>
      )}
      {open && (
        <div className="dock-pop chat panel">
          <div className="chat-log" ref={log}>
            {chat.length === 0 && <div className="chat-empty">{quip}</div>}
            {chat.map((c) => (
              <div key={c.id} className={`chat-line${c.from === you ? " me" : ""}`}>
                <b style={{ color: members?.find((m) => m.id === c.from)?.avatar.accentColor }}>{c.name}</b> {c.text}
              </div>
            ))}
          </div>
          <input
            ref={input}
            autoFocus
            className="chat-input"
            placeholder="Say something…"
            maxLength={140}
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") submit();
              if (e.key === "Escape") close();
              e.stopPropagation();
            }}
          />
        </div>
      )}
    </div>
  );
}

/** Whole seconds left of a wait that began at `since`; re-renders as it counts down. */
function useWait(since: number, seconds: number) {
  const [, tick] = useState(0);
  const left = since + cooldownMs(seconds) - performance.now();
  const waiting = left > 0;
  useEffect(() => {
    if (!waiting) return;
    const t = setInterval(() => tick((n) => n + 1), 200);
    return () => clearInterval(t);
  }, [waiting, since]);
  return waiting ? Math.ceil(left / 1000) : 0;
}

const PLAIN = EMOTES.filter((e) => !SHOWSTOPPERS.includes(e));

/** Emotes and throwables. Pick a throwable, then click a player's seat (scene/seats/Seats.tsx) to throw it. */
export function EmoteBar() {
  const send = useApp((s) => s.send);
  const settings = useApp((s) => s.view?.settings);
  const others = useApp((s) => s.view?.seats.some((id) => id && id !== s.view!.you) ?? false);
  const throwing = useUi((s) => s.throwing);
  const emoteWait = useWait(useUi((s) => s.emotedAt), settings?.emoteCooldown ?? 0);
  const throwWait = useWait(useUi((s) => s.threwAt), settings?.throwCooldown ?? 0);
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const aim = (t: Throwable | null) => useUi.getState().set({ throwing: t });
  const emote = (e: Emote) => {
    const { emotedAt, set } = useUi.getState();
    if (performance.now() - emotedAt < cooldownMs(settings?.emoteCooldown ?? 0)) return;
    set({ emotedAt: performance.now() });
    send({ t: "emote", emote: e });
  };
  const close = () => {
    setOpen(false);
    aim(null);
  };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
      const i = e.key === "0" ? 9 : /^[1-9]$/.test(e.key) ? Number(e.key) - 1 : -1;
      if (i >= 0 && i < PLAIN.length) emote(PLAIN[i]);
      if (e.key === "Escape") close();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });
  useClickAway(box, open || !!throwing, close, ".badge.target");
  // While aiming, the throwable itself is the mouse pointer.
  useEffect(() => {
    if (!throwing) return;
    const root = document.documentElement;
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40"><text x="20" y="31" font-size="30" text-anchor="middle">${THROW_ICON[throwing]}</text></svg>`;
    root.style.setProperty("--aim", `url("data:image/svg+xml,${encodeURIComponent(svg)}") 20 20, crosshair`);
    root.classList.add("aiming");
    return () => root.classList.remove("aiming");
  }, [throwing]);
  useEffect(() => () => useUi.getState().set({ throwing: null }), []);
  return (
    <div className="dock emote-corner" ref={box}>
      <button className={`dock-btn${open || throwing ? " on" : ""}`} onClick={() => (open || throwing ? close() : setOpen(true))} title="Emotes (keys 1–9, 0)">
        {throwing ? THROW_ICON[throwing] : "😀"}
      </button>
      {throwing && (
        <div className="aim-tip toast" role="status">
          Click a player to throw · Esc to cancel
        </div>
      )}
      {open && (
        <div className="dock-pop emote-tray panel">
          <div className="tray-title">Showstoppers</div>
          <div className="show-row">
            {SHOWSTOPPERS.map((e) => (
              <button
                key={e}
                className={`show-btn s-${e}`}
                disabled={emoteWait > 0}
                title={EMOTE_LABEL[e]}
                onClick={() => {
                  emote(e);
                  close();
                }}
              >
                <EmoteArt emote={e} still />
                <span>{e === "dab" ? "Dab" : "LG TV"}</span>
              </button>
            ))}
          </div>
          <div className="tray-title">
            Emotes{emoteWait > 0 && <b> · {emoteWait} s</b>}
          </div>
          <div className="emote-grid">
            {PLAIN.map((e, i) => (
              <button
                key={e}
                className="emote"
                disabled={emoteWait > 0}
                title={`${EMOTE_LABEL[e] ?? e}${i < 10 ? ` (${(i + 1) % 10})` : ""}`}
                onClick={() => {
                  emote(e);
                  close();
                }}
              >
                <EmoteArt emote={e} />
                {i < 10 && <kbd>{(i + 1) % 10}</kbd>}
              </button>
            ))}
          </div>
          {settings?.throwables && (
            <>
              <div className="tray-title">
                Throw at someone{throwWait > 0 && <b> · {throwWait} s</b>}
              </div>
              <div className="emote-grid throws">
                {THROWABLES.map((t) => (
                  <button
                    key={t}
                    className="emote"
                    disabled={throwWait > 0 || !others}
                    title={`Throw ${t}: then click a player`}
                    onClick={() => {
                      aim(t);
                      setOpen(false);
                    }}
                  >
                    {THROW_ICON[t]}
                  </button>
                ))}
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
