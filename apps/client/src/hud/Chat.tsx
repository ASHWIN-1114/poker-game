// Chat and emotes, both collapsed to round buttons: chat beside the action bar, emotes in the bottom-left
// corner, far from Check / Call (F42: an emote click landed on them when the turn came). Chat: Enter opens it, Enter sends, Escape closes; messages also
// appear as bubbles over the seats. Emotes: keys 1–9 and 0 (the first ten) work without opening the tray.
import { useEffect, useRef, useState } from "react";
import { EMOTES, THROWABLES } from "@poker/protocol";
import { EMOTE_ICON, EMOTE_LABEL, THROW_ICON } from "../shared/emotes";
import { useClickAway } from "./useClickAway";
import { useApp } from "../state/store";

export function Chat() {
  const chat = useApp((s) => s.chat);
  const you = useApp((s) => s.you);
  const send = useApp((s) => s.send);
  const members = useApp((s) => s.view?.members);
  const tip = useApp((s) => s.toasts.find((t) => t.at === "dock"));
  const [text, setText] = useState("");
  const [open, setOpen] = useState(false);
  const [seen, setSeen] = useState(0);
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
            {chat.length === 0 && <div className="chat-empty">Trash talk goes here.</div>}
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

export function EmoteBar() {
  const send = useApp((s) => s.send);
  const view = useApp((s) => s.view);
  const [open, setOpen] = useState(false);
  const [throwing, setThrowing] = useState<(typeof THROWABLES)[number] | null>(null);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.ctrlKey || e.metaKey || e.altKey) return;
      const i = e.key === "0" ? 9 : /^[1-9]$/.test(e.key) ? Number(e.key) - 1 : -1;
      if (i >= 0 && i < EMOTES.length) send({ t: "emote", emote: EMOTES[i] });
      if (e.key === "Escape") {
        setOpen(false);
        setThrowing(null);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [send]);
  const targets = (view?.seats ?? [])
    .map((id, seat) => ({ seat, m: id ? view!.members.find((x) => x.id === id) : null }))
    .filter((x) => x.m && x.m.id !== view?.you);
  const toggle = () => {
    setOpen(!open);
    setThrowing(null);
  };
  const close = () => {
    setOpen(false);
    setThrowing(null);
  };
  useClickAway(box, open, close);
  return (
    <div className="dock emote-corner" ref={box}>
      <button className={`dock-btn${open ? " on" : ""}`} onClick={toggle} title="Emotes (keys 1–9, 0)">
        😀
      </button>
      {open && (
        <div className="dock-pop emote-tray panel">
          <div className="emote-grid">
            {EMOTES.map((e, i) => (
              <button key={e} className="emote" title={`${EMOTE_LABEL[e] ?? e}${i < 10 ? ` (${(i + 1) % 10})` : ""}`} onClick={() => {
                  send({ t: "emote", emote: e });
                  close();
                }}
              >
                {EMOTE_ICON[e]}
                {i < 10 && <kbd>{(i + 1) % 10}</kbd>}
              </button>
            ))}
          </div>
          {view?.settings.throwables && (
            <div className="emote-grid throws">
              {THROWABLES.map((t) => (
                <button key={t} className={`emote${throwing === t ? " on" : ""}`} title={`Throw ${t}`} onClick={() => setThrowing(throwing === t ? null : t)}>
                  {THROW_ICON[t]}
                </button>
              ))}
            </div>
          )}
          {throwing && (
            <div className="throw-menu">
              <div className="throw-title">Throw {THROW_ICON[throwing]} at…</div>
              {targets.length === 0 && <div className="muted">Nobody to throw at</div>}
              {targets.map(({ seat, m }) => (
                <button
                  key={seat}
                  onClick={() => {
                    send({ t: "throw", item: throwing, target: seat });
                    setThrowing(null);
                    setOpen(false);
                  }}
                >
                  {m!.name}
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
