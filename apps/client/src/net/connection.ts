// One WebSocket to the room server. Rejoins with the saved token after any drop (backoff with
// jitter), so a refresh or a flaky connection lands the player back in the same seat.
import type { Avatar, ClientMsg, ServerMsg } from "@poker/protocol";

export type ConnStatus = "connecting" | "open" | "reconnecting" | "kicked" | "closed";

const tokenKey = (code: string) => `vr:token:${code}`;

export interface ConnectionHandlers {
  onMessage(msg: ServerMsg): void;
  onStatus(status: ConnStatus): void;
}

export class RoomConnection {
  private ws: WebSocket | null = null;
  private attempts = 0;
  private stopped = false;
  private retryTimer: ReturnType<typeof setTimeout> | null = null;
  private pingTimer: ReturnType<typeof setInterval> | null = null;

  constructor(
    readonly code: string,
    private profile: { name: string; avatar: Avatar },
    private handlers: ConnectionHandlers,
  ) {}

  get token() {
    return localStorage.getItem(tokenKey(this.code)) ?? undefined;
  }

  connect() {
    this.stopped = false;
    this.handlers.onStatus(this.attempts === 0 ? "connecting" : "reconnecting");
    const proto = location.protocol === "https:" ? "wss" : "ws";
    const ws = new WebSocket(`${proto}://${location.host}/api/room/${this.code}/ws`);
    this.ws = ws;
    ws.onopen = () => {
      this.attempts = 0;
      this.handlers.onStatus("open");
      this.send({ t: "join", token: this.token, name: this.profile.name, avatar: this.profile.avatar });
      this.pingTimer = setInterval(() => this.send({ t: "ping" }), 20_000);
    };
    ws.onmessage = (e) => {
      let msg: ServerMsg;
      try {
        msg = JSON.parse(e.data as string) as ServerMsg;
      } catch {
        return;
      }
      if (msg.t === "welcome") localStorage.setItem(tokenKey(this.code), msg.token);
      if (msg.t === "kicked") {
        this.stopped = true;
        localStorage.removeItem(tokenKey(this.code));
        this.handlers.onStatus("kicked");
      }
      this.handlers.onMessage(msg);
    };
    ws.onclose = () => {
      if (this.pingTimer) clearInterval(this.pingTimer);
      this.pingTimer = null;
      if (this.ws !== ws) return;
      this.ws = null;
      if (this.stopped) return;
      this.handlers.onStatus("reconnecting");
      const delay = Math.min(8000, 400 * 2 ** this.attempts) * (0.75 + Math.random() * 0.5);
      this.attempts++;
      this.retryTimer = setTimeout(() => this.connect(), delay);
    };
  }

  /** Update the name/look used for future joins (the server is told separately with "profile"). */
  setProfile(profile: { name: string; avatar: Avatar }) {
    this.profile = profile;
  }

  send(msg: ClientMsg) {
    if (this.ws?.readyState === WebSocket.OPEN) this.ws.send(JSON.stringify(msg));
  }

  close() {
    this.stopped = true;
    if (this.retryTimer) clearTimeout(this.retryTimer);
    if (this.pingTimer) clearInterval(this.pingTimer);
    const ws = this.ws;
    this.ws = null;
    ws?.close();
    this.handlers.onStatus("closed");
  }
}
