// App state: who I am, the room connection and the latest authoritative view from the server.
// The animated table state lives in `stage.ts`; the director moves it toward this view.
import { create } from "zustand";
import { randomAvatar, type Avatar, type ClientMsg, type RoomEvent, type RoomView, type ServerMsg } from "@poker/protocol";
import { RoomConnection, type ConnStatus } from "../net/connection";

export interface Profile {
  name: string;
  avatar: Avatar;
}

export interface ChatLine {
  id: number;
  from: string;
  name: string;
  text: string;
  at: number;
}

/** How long a toast takes to leave (matches .toast.out in styles.css). */
const TOAST_OUT_MS = 260;

export interface Toast {
  id: number;
  text: string;
  /** hint: a first-time tip (hud/Hints.tsx); stays longer. */
  kind: "info" | "error" | "hint";
  /** dock: shown as a callout above the chat button instead of top right, where far seat badges sit. */
  at?: "dock";
  /** Set just before it goes, so it can spring out instead of vanishing. */
  out?: boolean;
}

export interface FxEvent {
  id: number;
  kind: "emote" | "throw" | "chat";
  from: string;
  fromSeat: number | null;
  target?: number;
  value: string;
}

const PROFILE_KEY = "vr:profile";

function loadProfile(): Profile | null {
  try {
    const p = JSON.parse(localStorage.getItem(PROFILE_KEY) ?? "null");
    return p && typeof p.name === "string" && p.avatar ? p : null;
  } catch {
    return null;
  }
}

type Batch = { view: RoomView; events: RoomEvent[] };
const batchListeners = new Set<(b: Batch) => void>();
/** The director listens here for every state message, in order. */
export const onBatch = (fn: (b: Batch) => void) => {
  batchListeners.add(fn);
  return () => void batchListeners.delete(fn);
};
const fxListeners = new Set<(f: FxEvent) => void>();
export const onFx = (fn: (f: FxEvent) => void) => {
  fxListeners.add(fn);
  return () => void fxListeners.delete(fn);
};

interface AppState {
  code: string | null;
  profile: Profile | null;
  status: ConnStatus | "idle";
  you: string | null;
  view: RoomView | null;
  /** serverNow − Date.now(), smoothed. */
  clockOffset: number;
  chat: ChatLine[];
  toasts: Toast[];
  /** Set when the server refuses our look or name on join. */
  joinError: string | null;

  setProfile(p: Profile): void;
  enterRoom(code: string): void;
  leaveRoom(): void;
  send(msg: ClientMsg): void;
  toast(text: string, kind?: Toast["kind"], at?: Toast["at"]): void;
}

let conn: RoomConnection | null = null;
let seq = 0;

export const useApp = create<AppState>((set, get) => ({
  code: null,
  profile: loadProfile(),
  status: "idle",
  you: null,
  view: null,
  clockOffset: 0,
  chat: [],
  toasts: [],
  joinError: null,

  setProfile(p) {
    localStorage.setItem(PROFILE_KEY, JSON.stringify(p));
    set({ profile: p, joinError: null });
    if (conn) {
      conn.setProfile(p);
      if (get().you) conn.send({ t: "profile", name: p.name, avatar: p.avatar });
      else conn.connect();
    }
  },

  enterRoom(code) {
    const profile = get().profile ?? { name: "Player", avatar: randomAvatar() };
    conn?.close();
    set({ code, view: null, you: null, chat: [], joinError: null });
    conn = new RoomConnection(code, profile, {
      onStatus: (status) => set({ status }),
      onMessage: (msg) => handle(msg),
    });
    conn.connect();
  },

  leaveRoom() {
    conn?.close();
    conn = null;
    set({ code: null, view: null, you: null, status: "idle" });
  },

  send(msg) {
    conn?.send(msg);
  },

  toast(text, kind = "info", at) {
    const id = ++seq;
    set((s) => ({ toasts: [...s.toasts.slice(-3), { id, text, kind, at }] }));
    const life = kind === "hint" ? 7000 : kind === "error" ? 4200 : 3200;
    setTimeout(() => set((s) => ({ toasts: s.toasts.map((t) => (t.id === id ? { ...t, out: true } : t)) })), life - TOAST_OUT_MS);
    setTimeout(() => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })), life);
  },
}));

function handle(msg: ServerMsg) {
  const st = useApp.getState();
  switch (msg.t) {
    case "welcome":
      useApp.setState({ you: msg.you, joinError: null });
      return;
    case "state": {
      const offset = msg.view.serverNow - Date.now();
      const prev = st.view ? st.clockOffset : offset;
      useApp.setState({ view: msg.view, clockOffset: prev + (offset - prev) * 0.3 });
      for (const fn of batchListeners) fn({ view: msg.view, events: msg.events });
      return;
    }
    case "chat": {
      const line = { id: ++seq, from: msg.from, name: msg.name, text: msg.text, at: msg.at };
      useApp.setState({ chat: [...st.chat.slice(-80), line] });
      const seat = st.view?.members.find((m) => m.id === msg.from)?.seat ?? null;
      for (const fn of fxListeners) fn({ id: line.id, kind: "chat", from: msg.from, fromSeat: seat, value: msg.text });
      return;
    }
    case "emote":
      for (const fn of fxListeners) fn({ id: ++seq, kind: "emote", from: msg.from, fromSeat: msg.seat, value: msg.emote });
      return;
    case "throw":
      for (const fn of fxListeners)
        fn({ id: ++seq, kind: "throw", from: msg.from, fromSeat: msg.fromSeat, target: msg.target, value: msg.item });
      return;
    case "error":
      // Before we have joined, an error means the server refused our profile (e.g. look taken).
      if (!st.you) {
        useApp.setState({ joinError: msg.message });
        conn?.close();
        useApp.setState({ status: "idle" });
      } else st.toast(msg.message, "error");
      return;
    case "kicked":
      st.toast("The host removed you from the table", "error");
      return;
    case "pong":
      return;
  }
}

/** Server time now, in ms. */
export const serverNow = () => Date.now() + useApp.getState().clockOffset;
