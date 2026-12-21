// Chat log + input (Enter to type), and the emote / throwable bar (keys 1–8).
import { useEffect, useRef, useState } from "react";
import { EMOTES, THROWABLES } from "@poker/protocol";
import { useApp } from "../state/store";

export const EMOTE_ICON: Record<(typeof EMOTES)[number], string> = {
  wave: "👋",
  laugh: "😂",
  cry: "😭",
  angry: "😤",
  clap: "👏",
  thumbs: "👍",
  think: "🤔",
  cool: "😎",
};
export const THROW_ICON: Record<(typeof THROWABLES)[number], string> = {
  tomato: "🍅",
  rose: "🌹",
  chip: "🪙",
  confetti: "🎉",
  duck: "🦆",
};

export function Chat() {
  const chat = useApp((s) => s.chat);
  const send = useApp((s) => s.send);
  const [text, setText] = useState("");
  const [open, setOpen] = useState(true);
  const input = useRef<HTMLInputElement>(null);
  const log = useRef<HTMLDivElement>(null);

  useEffect(() => {
    log.current?.scrollTo({ top: log.current.scrollHeight });
  }, [chat]);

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

  const submit = () => {
    const t = text.trim();
    if (t) send({ t: "chat", text: t.slice(0, 140) });
    setText("");
    input.current?.blur();
  };

  return (
    <div className={`chat panel${open ? "" : " closed"}`}>
      <button className="chat-toggle" onClick={() => setOpen(!open)} title="Chat">
        💬
      </button>
      {open && (
        <>
          <div className="chat-log" ref={log}>
            {chat.length === 0 && <div className="chat-empty">Trash talk goes here. Press Enter to type.</div>}
            {chat.map((c) => (
              <div key={c.id} className="chat-line">
                <b>{c.name}</b> {c.text}
              </div>
            ))}
          </div>
          <input
            ref={input}
            className="chat-input"
            placeholder="Say something…"
            maxLength={140}
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") submit();
              if (e.key === "Escape") input.current?.blur();
              e.stopPropagation();
            }}
          />
        </>
      )}
    </div>
  );
}

export function EmoteBar() {
  const send = useApp((s) => s.send);
  const view = useApp((s) => s.view);
  const [throwing, setThrowing] = useState<(typeof THROWABLES)[number] | null>(null);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.ctrlKey || e.metaKey || e.altKey) return;
      const i = Number(e.key) - 1;
      if (i >= 0 && i < EMOTES.length) send({ t: "emote", emote: EMOTES[i] });
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [send]);
  const targets = (view?.seats ?? [])
    .map((id, seat) => ({ seat, m: id ? view!.members.find((x) => x.id === id) : null }))
    .filter((x) => x.m && x.m.id !== view?.you);
  return (
    <div className="emote-bar panel">
      {EMOTES.map((e, i) => (
        <button key={e} className="emote" title={`${e} (${i + 1})`} onClick={() => send({ t: "emote", emote: e })}>
          {EMOTE_ICON[e]}
        </button>
      ))}
      {view?.settings.throwables && (
        <>
          <span className="sep" />
          {THROWABLES.map((t) => (
            <button key={t} className={`emote${throwing === t ? " on" : ""}`} title={`Throw ${t}`} onClick={() => setThrowing(throwing === t ? null : t)}>
              {THROW_ICON[t]}
            </button>
          ))}
        </>
      )}
      {throwing && (
        <div className="throw-menu panel">
          <div className="throw-title">Throw {THROW_ICON[throwing]} at…</div>
          {targets.length === 0 && <div className="muted">Nobody to throw at</div>}
          {targets.map(({ seat, m }) => (
            <button
              key={seat}
              onClick={() => {
                send({ t: "throw", item: throwing, target: seat });
                setThrowing(null);
              }}
            >
              {m!.name}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
