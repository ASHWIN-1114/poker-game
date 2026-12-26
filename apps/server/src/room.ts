// A poker room: members, seats, host settings, timers and the current hand.
// Transport-free: the Durable Object (or a test) supplies the clock, sockets and storage.
import {
  applyAction,
  autoAction,
  dealtInSeats,
  evaluate,
  legalActions,
  nextButton,
  RuleError,
  rankOf,
  startHand,
  suitOf,
  viewFor,
  type Action,
  type Card,
  type HandEvent,
  type HandState,
} from "@poker/engine";
import {
  ClientMsg,
  DEFAULT_SETTINGS,
  SettingsSchema,
  avatarKey,
  type Avatar,
  cooldownMs,
  type LedgerEntry,
  type LedgerRow,
  type MemberView,
  type RoomEvent,
  type RoomView,
  type ServerMsg,
  type SessionStats,
  type Settings,
  type Transfer,
} from "@poker/protocol";
import { MAX_SEATS, handEndShowMs, randomAvatar } from "@poker/protocol";
import { cleanText } from "./profanity";

export interface IO {
  send(conn: string, msg: ServerMsg): void;
  close(conn: string): void;
}

export interface RoomDeps {
  io: IO;
  now(): number;
  shuffle(): Card[];
  random(): number;
  newId(): string;
}

interface Member {
  id: string;
  token: string;
  name: string;
  avatar: Avatar;
  seat: number | null;
  stack: number;
  connected: boolean;
  isBot: boolean;
  sittingOut: boolean;
  timeouts: number;
  timeBank: number;
  rebuys: number;
  busted: boolean;
  leaving: boolean;
  pendingChips: number;
  lastChatAt: number;
  lastEmoteAt: number;
  /** Absent in older saves. */
  lastThrowAt?: number;
}

export interface RoomState {
  code: string;
  hostId: string | null;
  /** When the host's last connection closed; after HOST_HANDOVER_MS another connected player becomes host. Absent in older saves. */
  hostAwaySince?: number | null;
  members: Record<string, Member>;
  seats: (string | null)[];
  settings: Settings;
  status: RoomView["status"];
  started: boolean;
  handNo: number;
  button: number;
  hand: HandState | null;
  turn: { seat: number; endsAt: number; total: number; usingTimeBank: boolean; bankStartedAt: number } | null;
  pausedTurnLeft: number | null;
  nextHandAt: number | null;
  /** autoNextHand off: the hand is over, waiting for the host; `showUntil` = when its show ends. */
  awaitingNext: boolean;
  showUntil: number;
  botAt: number | null;
  shown: { seat: number; hole: string[]; handName: string | null }[];
  rabbit: string[] | null;
  lastWinners: RoomView["lastWinners"];
  ledger: LedgerEntry[];
  ledgerSeq: number;
  stats: Record<string, SessionStats>;
  vpipThisHand: string[];
  handsSinceRefill: number;
  endAfterThisHand: boolean;
}

const BOT_NAMES = ["Lucky Lou", "Dot", "Big Sal", "Mona", "Slim Jim", "Rosa", "Dutch", "Pip", "Tex", "Goldie", "Moe", "Vera", "Ace", "Bea"];

export { MAX_SEATS };

export function newRoomState(code: string): RoomState {
  return {
    code,
    hostId: null,
    hostAwaySince: null,
    members: {},
    seats: Array(MAX_SEATS).fill(null),
    settings: { ...DEFAULT_SETTINGS },
    status: "waiting",
    started: false,
    handNo: 0,
    button: -1,
    hand: null,
    turn: null,
    pausedTurnLeft: null,
    nextHandAt: null,
    awaitingNext: false,
    showUntil: 0,
    botAt: null,
    shown: [],
    rabbit: null,
    lastWinners: [],
    ledger: [],
    ledgerSeq: 0,
    stats: {},
    vpipThisHand: [],
    handsSinceRefill: 0,
    endAfterThisHand: false,
  };
}

class UserError extends Error {}

/** Slack on top of the client's show before the next deal (network, slow frames). */
const SHOW_SLACK_MS = 900;
const COOLDOWN_SLACK_MS = 250;
/** A host gone this long (browser closed, token lost) hands the room to a connected player (decision 78). */
export const HOST_HANDOVER_MS = 90_000;

export class Room {
  /** connection id → member id (null until joined) */
  private conns = new Map<string, string | null>();
  private pending: RoomEvent[] = [];

  constructor(public state: RoomState, private deps: RoomDeps) {
    // A room saved before a setting existed gets that setting's default.
    state.settings = { ...DEFAULT_SETTINGS, ...state.settings };
  }

  // --- connections ----------------------------------------------------------------------

  connect(conn: string) {
    this.conns.set(conn, null);
  }

  /** After the Durable Object wakes from hibernation. */
  restore(conn: string, memberId: string | null) {
    this.conns.set(conn, memberId && this.state.members[memberId] ? memberId : null);
  }

  memberOf(conn: string) {
    return this.conns.get(conn) ?? null;
  }

  disconnect(conn: string) {
    const id = this.conns.get(conn);
    this.conns.delete(conn);
    if (id && this.state.members[id] && ![...this.conns.values()].includes(id)) {
      this.state.members[id].connected = false;
      if (id === this.state.hostId) this.state.hostAwaySince = this.deps.now();
      this.reschedule();
      this.broadcast();
    }
  }

  handle(conn: string, raw: string) {
    let msg: ClientMsg;
    try {
      const parsed = ClientMsg.safeParse(JSON.parse(raw));
      if (!parsed.success) throw new UserError("Bad message");
      msg = parsed.data;
    } catch {
      this.deps.io.send(conn, { t: "error", message: "Bad message" });
      return;
    }
    if (msg.t === "ping") {
      this.deps.io.send(conn, { t: "pong" });
      return;
    }
    try {
      if (msg.t === "join") this.join(conn, msg);
      else {
        const id = this.conns.get(conn);
        if (!id) throw new UserError("Join first");
        this.dispatch(this.state.members[id], msg);
      }
    } catch (e) {
      if (e instanceof UserError || e instanceof RuleError) this.deps.io.send(conn, { t: "error", message: e.message });
      else throw e;
    }
    this.broadcast();
  }

  /** Run whatever timers are due. Returns the next alarm time (or null). */
  alarm(): number | null {
    const now = this.deps.now();
    const s = this.state;
    let changed = false;
    const handover = this.hostHandoverAt();
    if (handover !== null && now >= handover) {
      const next = this.hostCandidate()!;
      s.hostId = next.id;
      s.hostAwaySince = null;
      this.pending.push({ type: "host", id: next.id, name: next.name });
      changed = true;
    }
    for (let guard = 0; guard < 50; guard++) {
      if (s.status !== "paused" && s.botAt !== null && now >= s.botAt) {
        s.botAt = null;
        this.botAct();
        changed = true;
        continue;
      }
      if (s.status !== "paused" && s.turn && now >= s.turn.endsAt) {
        this.onTurnTimeout();
        changed = true;
        continue;
      }
      if (s.nextHandAt !== null && now >= s.nextHandAt) {
        s.nextHandAt = null;
        this.maybeStartHand();
        changed = true;
        continue;
      }
      break;
    }
    if (changed) this.broadcast();
    return this.nextAlarm();
  }

  nextAlarm(): number | null {
    const s = this.state;
    const handover = this.hostHandoverAt();
    const times = (s.status === "paused" ? [handover] : [s.turn?.endsAt, s.nextHandAt, s.botAt, handover]).filter((t): t is number => typeof t === "number");
    return times.length ? Math.min(...times) : null;
  }

  /** When the away host's room passes on; null while the host is here or nobody else is connected to take it. */
  private hostHandoverAt(): number | null {
    const since = this.state.hostAwaySince;
    return since != null && this.hostCandidate() ? since + HOST_HANDOVER_MS : null;
  }

  /** Who takes over from an away host: a connected human, seated players first, then whoever joined earliest. */
  private hostCandidate(): Member | null {
    const s = this.state;
    const here = Object.values(s.members).filter((m) => m.connected && !m.isBot && m.id !== s.hostId);
    return here.find((m) => m.seat !== null) ?? here[0] ?? null;
  }

  // --- message handlers -----------------------------------------------------------------

  private join(conn: string, msg: Extract<ClientMsg, { t: "join" }>) {
    const s = this.state;
    let m = msg.token ? Object.values(s.members).find((x) => x.token === msg.token && !x.isBot) : undefined;
    if (!m) {
      if (s.settings.locked && s.hostId) throw new UserError("This room is locked by the host");
      if (Object.keys(s.members).length >= 60) throw new UserError("Room is full");
      this.assertUniqueLook(msg.avatar, null);
      m = {
        id: this.deps.newId(),
        token: this.deps.newId() + this.deps.newId(),
        name: this.uniqueName(msg.name, null),
        avatar: msg.avatar,
        seat: null,
        stack: 0,
        connected: true,
        isBot: false,
        sittingOut: false,
        timeouts: 0,
        timeBank: s.settings.timeBank,
        rebuys: 0,
        busted: false,
        leaving: false,
        pendingChips: 0,
        lastChatAt: 0,
        lastEmoteAt: 0,
      };
      s.members[m.id] = m;
      if (!s.hostId) s.hostId = m.id;
      this.pending.push({ type: "joined", id: m.id, name: m.name });
    }
    m.connected = true;
    if (m.id === s.hostId) s.hostAwaySince = null;
    this.conns.set(conn, m.id);
    this.deps.io.send(conn, { t: "welcome", you: m.id, token: m.token });
    this.reschedule();
  }

  private dispatch(m: Member, msg: Exclude<ClientMsg, { t: "join" } | { t: "ping" }>) {
    const s = this.state;
    switch (msg.t) {
      case "profile": {
        if (msg.name) m.name = this.uniqueName(msg.name, m.id);
        if (msg.avatar) {
          this.assertUniqueLook(msg.avatar, m.id);
          m.avatar = msg.avatar;
        }
        return;
      }
      case "sit":
        return this.sit(m, msg.seat, msg.buyIn);
      case "stand":
        return this.stand(m);
      case "sitOut": {
        if (m.seat === null) throw new UserError("You are not seated");
        if (!msg.value && m.busted) throw new UserError("Rebuy first");
        m.sittingOut = msg.value;
        if (!msg.value) m.timeouts = 0;
        this.maybeStartSoon();
        return;
      }
      case "rebuy":
        return this.rebuy(m, msg.amount);
      case "act": {
        if (!s.hand || s.hand.complete || msg.handNo !== s.handNo) throw new UserError("That hand is over");
        if (m.seat === null || s.hand.toAct !== m.seat) throw new UserError("Not your turn");
        this.act(m, msg.action);
        return;
      }
      case "show": {
        if (!s.settings.allowShowCards) throw new UserError("Showing cards is off");
        const h = s.hand;
        if (!h || !h.complete || m.seat === null) throw new UserError("Nothing to show");
        const p = h.players.find((x) => x.seat === m.seat);
        if (!p || s.shown.some((x) => x.seat === m.seat) || h.result?.reveals.some((r) => r.seat === m.seat)) return;
        this.showHole(p.seat, p.hole);
        return;
      }
      case "rabbit": {
        if (!s.settings.rabbitHunt) throw new UserError("Rabbit hunting is off");
        const h = s.hand;
        if (!h || !h.complete || s.rabbit || h.board.length >= 5) return;
        this.dealRabbit();
        // The next deal (by itself or the host's) waits for these cards to turn over.
        const until = this.deps.now() + handEndShowMs(this.pending) + SHOW_SLACK_MS;
        s.showUntil = Math.max(s.showUntil, until);
        if (s.nextHandAt !== null) s.nextHandAt = Math.max(s.nextHandAt, until);
        return;
      }
      case "chat": {
        const now = this.deps.now();
        if (now - m.lastChatAt < 600) throw new UserError("Slow down a little");
        m.lastChatAt = now;
        const text = s.settings.profanityFilter ? cleanText(msg.text) : msg.text;
        this.sendAll({ t: "chat", from: m.id, name: m.name, text, at: now });
        return;
      }
      case "emote": {
        this.cooldown(m, "lastEmoteAt", s.settings.emoteCooldown, "emote");
        this.sendAll({ t: "emote", from: m.id, seat: m.seat, emote: msg.emote });
        return;
      }
      case "throw": {
        if (!s.settings.throwables) throw new UserError("Throwing is off");
        if (!s.seats[msg.target]) return;
        this.cooldown(m, "lastThrowAt", s.settings.throwCooldown, "throw");
        this.sendAll({ t: "throw", from: m.id, fromSeat: m.seat, target: msg.target, item: msg.item });
        return;
      }
      case "settings":
        this.assertHost(m);
        return this.updateSettings(msg.patch);
      case "host":
        this.assertHost(m);
        return this.hostOp(msg.op, msg.id, msg.amount);
    }
  }

  /** Host-set wait between two emotes, or two throws, by one player. A little slack for network jitter. */
  private cooldown(m: Member, last: "lastEmoteAt" | "lastThrowAt", seconds: number, what: string) {
    const now = this.deps.now();
    const left = (m[last] ?? 0) + cooldownMs(seconds) - now;
    if (left > COOLDOWN_SLACK_MS) throw new UserError(`You can ${what} again in ${Math.ceil(left / 1000)} s`);
    m[last] = now;
  }

  private assertHost(m: Member) {
    if (this.state.hostId !== m.id) throw new UserError("Only the host can do that");
  }

  private assertUniqueLook(avatar: Avatar, self: string | null) {
    const key = avatarKey(avatar);
    if (Object.values(this.state.members).some((x) => x.id !== self && avatarKey(x.avatar) === key)) {
      throw new UserError("Someone already has that exact look. Change one detail!");
    }
  }

  private uniqueName(name: string, self: string | null) {
    const taken = new Set(Object.values(this.state.members).filter((x) => x.id !== self).map((x) => x.name.toLowerCase()));
    if (!taken.has(name.toLowerCase())) return name;
    for (let i = 2; ; i++) if (!taken.has(`${name} ${i}`.toLowerCase())) return `${name} ${i}`;
  }

  private inLiveHand(m: Member) {
    const h = this.state.hand;
    return !!h && !h.complete && m.seat !== null && h.players.some((p) => p.seat === m.seat && !p.folded);
  }

  private sit(m: Member, seat: number, buyIn: number) {
    const s = this.state;
    if (m.seat !== null) throw new UserError("You already have a seat");
    if (seat >= s.settings.maxSeats) throw new UserError("That seat is not available");
    if (s.seats[seat]) throw new UserError("Seat taken");
    if (buyIn < s.settings.minBuyIn || buyIn > s.settings.maxBuyIn) {
      throw new UserError(`Buy-in must be between ${s.settings.minBuyIn} and ${s.settings.maxBuyIn}`);
    }
    s.seats[seat] = m.id;
    m.seat = seat;
    m.stack = buyIn;
    m.busted = false;
    m.sittingOut = false;
    m.leaving = false;
    m.timeouts = 0;
    // Coming back after losing everything is a rebuy too; coming back after cashing out is not.
    const last = s.ledger.filter((e) => e.memberId === m.id).at(-1);
    const again = !!last && last.kind !== "cashout";
    if (again) m.rebuys += 1;
    this.addLedger(m, again ? "rebuy" : "buyin", buyIn);
    this.pending.push({ type: "sat", id: m.id, seat });
    this.maybeStartSoon();
  }

  private stand(m: Member) {
    if (m.seat === null) return;
    if (this.inLiveHand(m)) {
      m.leaving = true;
      if (this.state.hand!.toAct === m.seat) this.act(m, { type: "fold" });
      return;
    }
    this.unseat(m);
  }

  private unseat(m: Member) {
    const s = this.state;
    if (m.seat === null) return;
    this.bankPending(m);
    if (m.stack > 0) this.addLedger(m, "cashout", m.stack);
    this.pending.push({ type: "stood", id: m.id, seat: m.seat });
    s.seats[m.seat] = null;
    m.seat = null;
    m.stack = 0;
    m.leaving = false;
    m.sittingOut = false;
    m.busted = false;
  }

  /** Chips bought (or taken away by the host) during a hand reach the stack; the ledger keeps what really moved. */
  private bankPending(m: Member) {
    const total = m.stack + m.pendingChips;
    if (total < 0) this.addLedger(m, "adjust", -total);
    m.stack = Math.max(0, total);
    m.pendingChips = 0;
  }

  private rebuy(m: Member, amount: number) {
    const st = this.state.settings;
    if (m.seat === null) throw new UserError("Take a seat first");
    if (st.rebuys === "never") throw new UserError("Rebuys are off");
    const current = m.stack + m.pendingChips;
    if (st.rebuys === "busted" && current > 0) throw new UserError("You can rebuy once you're out of chips");
    if (st.maxRebuys > 0 && m.rebuys >= st.maxRebuys) throw new UserError("No rebuys left");
    if (current + amount > st.maxBuyIn) throw new UserError(`You can have at most ${st.maxBuyIn} chips`);
    m.rebuys += 1;
    this.addLedger(m, "rebuy", amount);
    if (this.inLiveHand(m)) m.pendingChips += amount;
    else {
      m.stack += amount;
      m.busted = false;
      m.sittingOut = false;
    }
    this.maybeStartSoon();
  }

  private updateSettings(patch: Partial<Settings>) {
    const s = this.state;
    const next = SettingsSchema.parse({ ...s.settings, ...patch });
    if (next.bigBlind < next.smallBlind) throw new UserError("Big blind must be at least the small blind");
    if (next.minBuyIn > next.maxBuyIn) throw new UserError("Minimum buy-in is above the maximum");
    const highest = s.seats.reduce((a, id, i) => (id ? i : a), -1);
    if (next.maxSeats <= highest) throw new UserError(`Seat ${highest + 1} is occupied; move players first`);
    // A bigger bank tops everyone up by the difference; a smaller one only caps what is left.
    if (patch.timeBank !== undefined) {
      const grow = next.timeBank - s.settings.timeBank;
      for (const m of Object.values(s.members)) m.timeBank = grow > 0 ? Math.min(next.timeBank, m.timeBank + grow) : Math.min(m.timeBank, next.timeBank);
    }
    s.settings = next;
    // Switching back to automatic while the table waits for the host: carry on by itself.
    if (next.autoNextHand && s.awaitingNext) this.dealNextNow();
  }

  private hostOp(op: Extract<ClientMsg, { t: "host" }>["op"], id?: string, amount?: number) {
    const s = this.state;
    const target = id ? s.members[id] : undefined;
    switch (op) {
      case "start":
        s.started = true;
        s.awaitingNext = false;
        if (s.status === "waiting" || s.status === "ended") s.status = "playing";
        s.endAfterThisHand = false;
        this.maybeStartSoon(500);
        return;
      case "pause":
        if (s.status !== "playing") return;
        s.status = "paused";
        if (s.turn) s.pausedTurnLeft = Math.max(0, s.turn.endsAt - this.deps.now());
        s.nextHandAt = null;
        return;
      case "resume":
        if (s.status !== "paused") return;
        s.status = "playing";
        if (s.turn && s.pausedTurnLeft !== null) s.turn.endsAt = this.deps.now() + s.pausedTurnLeft;
        s.pausedTurnLeft = null;
        if (!s.hand || s.hand.complete) this.maybeStartSoon(1500);
        else this.reschedule();
        return;
      case "endHandsAfterThis":
        s.endAfterThisHand = !s.endAfterThisHand;
        return;
      case "nextHand":
        this.dealNextNow();
        return;
      case "shuffleSeats": {
        // Random seating order: the seated players trade places among the seats already taken.
        if (s.hand && !s.hand.complete) throw new UserError("Shuffle seats between hands");
        const seated = Object.values(s.members).filter((m) => m.seat !== null);
        if (seated.length < 2) throw new UserError("Seat at least two players first");
        const places = seated.map((m) => m.seat!).sort((a, b) => a - b);
        for (let i = seated.length - 1; i > 0; i--) {
          const j = Math.floor(this.deps.random() * (i + 1));
          [seated[i], seated[j]] = [seated[j], seated[i]];
        }
        seated.forEach((m, i) => {
          m.seat = places[i];
          s.seats[places[i]] = m.id;
        });
        return;
      }
      case "kick": {
        if (!target || target.id === s.hostId) throw new UserError("Can't kick that player");
        if (this.inLiveHand(target)) {
          target.leaving = true;
          if (s.hand!.toAct === target.seat) this.act(target, { type: "fold" });
        } else this.unseat(target);
        for (const [conn, mid] of this.conns) {
          if (mid === target.id) {
            this.deps.io.send(conn, { t: "kicked" });
            this.deps.io.close(conn);
            this.conns.delete(conn);
          }
        }
        if (target.seat === null) delete s.members[target.id];
        else target.token = this.deps.newId(); // old link can't reclaim the seat
        target.connected = false;
        this.pending.push({ type: "left", id: target.id, name: target.name });
        return;
      }
      case "transfer":
        if (!target || target.isBot) throw new UserError("Pick a player");
        s.hostId = target.id;
        s.hostAwaySince = target.connected ? null : this.deps.now();
        this.pending.push({ type: "host", id: target.id, name: target.name });
        return;
      case "adjust": {
        if (!target || target.seat === null || !amount) throw new UserError("Pick a seated player and an amount");
        this.addLedger(target, "adjust", amount);
        target.pendingChips += amount;
        if (!this.inLiveHand(target)) {
          this.bankPending(target);
          if (target.stack > 0) target.busted = false;
        }
        this.maybeStartSoon();
        return;
      }
      case "addBot": {
        const seat = s.seats.findIndex((x, i) => !x && i < s.settings.maxSeats);
        if (seat === -1) throw new UserError("No free seat");
        const used = new Set(Object.values(s.members).map((x) => x.name));
        const name = BOT_NAMES.find((n) => !used.has(n)) ?? `Bot ${seat + 1}`;
        let avatar = randomAvatar(this.deps.random);
        while (Object.values(s.members).some((x) => avatarKey(x.avatar) === avatarKey(avatar))) avatar = randomAvatar(this.deps.random);
        const bot: Member = {
          id: this.deps.newId(),
          token: this.deps.newId(),
          name,
          avatar,
          seat: null,
          stack: 0,
          connected: true,
          isBot: true,
          sittingOut: false,
          timeouts: 0,
          timeBank: 0,
          rebuys: 0,
          busted: false,
          leaving: false,
          pendingChips: 0,
          lastChatAt: 0,
          lastEmoteAt: 0,
        };
        s.members[bot.id] = bot;
        this.sit(bot, seat, Math.min(s.settings.maxBuyIn, Math.max(s.settings.minBuyIn, s.settings.startingStack)));
        return;
      }
      case "removeBots":
        for (const b of Object.values(s.members).filter((x) => x.isBot)) {
          if (this.inLiveHand(b)) {
            b.leaving = true;
            if (s.hand!.toAct === b.seat) this.act(b, { type: "fold" });
          } else {
            this.unseat(b);
            delete s.members[b.id];
          }
        }
        return;
    }
  }

  // --- the hand -------------------------------------------------------------------------

  /** Ends the wait for the host (manual next hand): deals as soon as the last hand's show is over. */
  private dealNextNow() {
    const s = this.state;
    if (!s.awaitingNext) return;
    s.awaitingNext = false;
    s.nextHandAt = Math.max(this.deps.now() + 300, s.showUntil);
  }

  private maybeStartSoon(delay = 1200) {
    const s = this.state;
    if (!s.started || s.status !== "playing" || s.awaitingNext) return;
    if (s.hand && !s.hand.complete) return;
    const at = this.deps.now() + delay;
    if (s.nextHandAt === null || s.nextHandAt > at) s.nextHandAt = at;
  }

  private maybeStartHand() {
    const s = this.state;
    if (!s.started || s.status !== "playing" || s.awaitingNext) return;
    if (s.hand && !s.hand.complete) return;
    const seated = Object.values(s.members).filter((m) => m.seat !== null && !m.leaving);
    const dealt = dealtInSeats(seated.map((m) => ({ seat: m.seat!, stack: m.stack, sittingOut: m.sittingOut })));
    if (dealt.length < 2) {
      s.hand = s.hand?.complete ? s.hand : null;
      return;
    }
    s.button = nextButton(s.button, dealt);
    const players = dealt.map((seat) => {
      const m = this.bySeat(seat)!;
      return { seat, id: m.id, stack: m.stack };
    });
    const cfg = s.settings;
    const { state, events } = startHand(
      players,
      s.button,
      { betting: cfg.betting, smallBlind: cfg.smallBlind, bigBlind: cfg.bigBlind, ante: cfg.ante, anteType: cfg.anteType },
      this.deps.shuffle(),
    );
    s.handNo += 1;
    s.hand = state;
    s.shown = [];
    s.rabbit = null;
    s.lastWinners = [];
    s.vpipThisHand = [];
    for (const p of players) this.statFor(p.id).hands += 1;
    this.pending.push({ type: "handStart", handNo: s.handNo });
    this.afterHand(events);
  }

  private act(m: Member, action: Action) {
    const s = this.state;
    const hand = s.hand!;
    const turn = s.turn;
    if (turn?.usingTimeBank && turn.seat === m.seat) {
      const used = Math.ceil((this.deps.now() - turn.bankStartedAt) / 1000);
      m.timeBank = Math.max(0, m.timeBank - used);
    }
    const { state, events } = applyAction(hand, m.seat!, action);
    if (hand.street === "preflop" && (action.type === "call" || action.type === "raise") && !s.vpipThisHand.includes(m.id)) {
      s.vpipThisHand.push(m.id);
    }
    if (!m.isBot) m.timeouts = 0;
    s.hand = state;
    this.afterHand(events);
  }

  private afterHand(events: HandEvent[]) {
    const s = this.state;
    this.pending.push(...events);
    const hand = s.hand!;
    // Keep members' visible stacks in sync with the hand. A folded player's chips can't change in it any
    // more, but they may have rebought or left and sat back down since: never overwrite those.
    for (const p of hand.players) {
      if (p.folded) continue;
      const m = s.members[p.id];
      if (m) m.stack = p.stack;
    }
    if (hand.complete) {
      this.finishHand();
      return;
    }
    const m = this.bySeat(hand.toAct!)!;
    if (m.leaving) {
      this.act(m, { type: "fold" });
      return;
    }
    const now = this.deps.now();
    const seconds = m.connected || m.isBot ? s.settings.actionTime : Math.min(s.settings.actionTime, 10);
    s.turn = { seat: hand.toAct!, endsAt: now + seconds * 1000, total: seconds, usingTimeBank: false, bankStartedAt: 0 };
    s.botAt = m.isBot ? now + 700 + Math.floor(this.deps.random() * 1300) : null;
  }

  private onTurnTimeout() {
    const s = this.state;
    const hand = s.hand;
    const turn = s.turn;
    if (!hand || hand.complete || !turn) {
      s.turn = null;
      return;
    }
    const m = this.bySeat(turn.seat)!;
    if (!turn.usingTimeBank && m.connected && !m.isBot && m.timeBank > 0) {
      const now = this.deps.now();
      s.turn = { ...turn, endsAt: now + m.timeBank * 1000, total: m.timeBank, usingTimeBank: true, bankStartedAt: now };
      return;
    }
    if (turn.usingTimeBank) m.timeBank = 0;
    this.pending.push({ type: "timeout", seat: turn.seat });
    m.timeouts += 1;
    if (m.timeouts >= s.settings.sitOutAfterTimeouts) m.sittingOut = true;
    const { state, events } = applyAction(hand, turn.seat, autoAction(hand));
    s.hand = state;
    this.afterHand(events);
  }

  /** Deals the rest of the board after a hand that ended early, burns included (once per hand). */
  private dealRabbit() {
    const s = this.state;
    const h = s.hand!;
    if (s.rabbit || h.board.length >= 5) return;
    const deck = [...h.deck];
    const cards: string[] = [];
    let board = h.board.length;
    while (board < 5) {
      deck.shift(); // burn
      const n = board === 0 ? 3 : 1;
      cards.push(...deck.splice(0, n));
      board += n;
    }
    s.rabbit = cards;
    this.pending.push({ type: "rabbit", cards });
  }

  /** Turns up one seat's hole cards after the hand, named against the board (plus the rabbit cards). */
  private showHole(seat: number, hole: readonly string[]) {
    const s = this.state;
    const board = [...s.hand!.board, ...(s.rabbit ?? [])];
    const handName = board.length >= 3 ? evaluate([...hole, ...board]).name : null;
    s.shown.push({ seat, hole: [...hole], handName });
    this.pending.push({ type: "show", seat, hole: [...hole], handName });
  }

  /**
   * After the award: the rest of the board (rabbit hunt), then every hand nobody has seen yet, folded
   * ones too (showAllHands), in seat order from the button. Only ever after the hand is complete.
   */
  private endOfHandReveals() {
    const s = this.state;
    const h = s.hand!;
    if (s.settings.rabbitHunt && s.settings.autoRabbit) this.dealRabbit();
    if (!s.settings.showAllHands) return;
    const seen = new Set([...h.result!.reveals.map((r) => r.seat), ...s.shown.map((x) => x.seat)]);
    const order = [...h.players].sort((a, b) => ((a.seat - h.button + MAX_SEATS - 1) % MAX_SEATS) - ((b.seat - h.button + MAX_SEATS - 1) % MAX_SEATS));
    for (const p of order) if (!seen.has(p.seat) && p.hole.length === 2) this.showHole(p.seat, p.hole);
  }

  private finishHand() {
    const s = this.state;
    const hand = s.hand!;
    const res = hand.result!;
    this.endOfHandReveals();
    s.turn = null;
    s.botAt = null;
    const winners = new Map<number, { amount: number; handName: string | null }>();
    for (const pot of res.pots) {
      for (const w of pot.winners) {
        const cur = winners.get(w.seat) ?? { amount: 0, handName: pot.handName };
        cur.amount += w.amount;
        winners.set(w.seat, cur);
      }
    }
    s.lastWinners = [...winners.entries()].map(([seat, w]) => ({ seat, ...w }));
    const potSize = res.pots.reduce((a, p) => a + p.amount, 0);
    for (const p of hand.players) {
      const st = this.statFor(p.id);
      if (winners.has(p.seat) && res.net[p.seat] > 0) {
        st.won += 1;
        if (res.wentToShowdown) st.showdownsWon += 1;
        st.biggestPot = Math.max(st.biggestPot, potSize);
      }
    }
    for (const id of s.vpipThisHand) this.statFor(id).vpip += 1;

    for (const m of Object.values(s.members)) {
      if (m.seat === null) continue;
      if (m.pendingChips) this.bankPending(m);
      if (m.leaving) {
        this.unseat(m);
        if (m.isBot || !m.connected) {
          if (m.isBot) delete s.members[m.id];
        }
        continue;
      }
      if (m.stack === 0) m.busted = true;
      else m.busted = false;
    }

    s.handsSinceRefill += 1;
    if (s.settings.timeBankRefillHands > 0 && s.handsSinceRefill >= s.settings.timeBankRefillHands) {
      s.handsSinceRefill = 0;
      for (const m of Object.values(s.members)) m.timeBank = s.settings.timeBank;
    }

    if (s.endAfterThisHand) {
      s.endAfterThisHand = false;
      s.started = false;
      s.status = "ended";
      s.nextHandAt = null;
      return;
    }
    // The host's delay is a floor; the next deal also waits for clients to finish showing this
    // hand's end (runout, reveals, one award per pot, the last banner), plus a breath.
    const show = handEndShowMs(this.pending) + SHOW_SLACK_MS;
    if (!s.settings.autoNextHand) {
      // The host deals the next hand; it still never starts before this hand's show is over.
      s.awaitingNext = true;
      s.showUntil = this.deps.now() + show;
      s.nextHandAt = null;
      return;
    }
    const floor = s.settings.nextHandDelay * 1000 + (res.wentToShowdown ? 2500 : 0);
    s.nextHandAt = this.deps.now() + Math.max(floor, show);
  }

  private botAct() {
    const s = this.state;
    const hand = s.hand;
    if (!hand || hand.complete || hand.toAct === null) return;
    const m = this.bySeat(hand.toAct)!;
    if (!m.isBot) return;
    this.act(m, botDecision(hand, this.deps.random));
  }

  // --- helpers ----------------------------------------------------------------------------

  private reschedule() {
    // Disconnected players to act get a shorter clock.
    const s = this.state;
    if (!s.turn || !s.hand || s.hand.complete || s.status === "paused") return;
    const m = this.bySeat(s.turn.seat);
    if (m && !m.connected && !m.isBot && !s.turn.usingTimeBank) {
      s.turn.endsAt = Math.min(s.turn.endsAt, this.deps.now() + 10_000);
    }
  }

  private bySeat(seat: number) {
    const id = this.state.seats[seat];
    return id ? this.state.members[id] : undefined;
  }

  private statFor(id: string) {
    return (this.state.stats[id] ??= { hands: 0, won: 0, vpip: 0, biggestPot: 0, showdownsWon: 0 });
  }

  private addLedger(m: Member, kind: LedgerEntry["kind"], amount: number) {
    const s = this.state;
    s.ledger.push({ id: ++s.ledgerSeq, memberId: m.id, name: m.name, kind, amount, at: this.deps.now() });
  }

  private sendAll(msg: ServerMsg) {
    for (const [conn, id] of this.conns) if (id) this.deps.io.send(conn, msg);
  }

  // --- views ------------------------------------------------------------------------------

  ledger(): NonNullable<RoomView["ledger"]> {
    const s = this.state;
    const rows = new Map<string, LedgerRow>();
    for (const e of s.ledger) {
      const r = rows.get(e.memberId) ?? { memberId: e.memberId, name: s.members[e.memberId]?.name ?? e.name, buyIns: 0, cashOuts: 0, onTable: 0, net: 0 };
      if (e.kind === "cashout") r.cashOuts += e.amount;
      else r.buyIns += e.amount;
      rows.set(e.memberId, r);
    }
    for (const r of rows.values()) {
      const m = s.members[r.memberId];
      r.onTable = m && m.seat !== null ? m.stack + m.pendingChips : 0;
      // Chips in the pot still count as their owner's until the hand is won, so the nets always add up to 0.
      if (s.hand && !s.hand.complete) r.onTable += s.hand.players.find((p) => p.id === r.memberId)?.total ?? 0;
      r.net = r.cashOuts + r.onTable - r.buyIns;
    }
    return { rows: [...rows.values()], transfers: settle([...rows.values()]), entries: s.ledger.slice(-200) };
  }

  view(forMember: string | null): RoomView {
    const s = this.state;
    const me = forMember ? s.members[forMember] : undefined;
    let hand = null;
    if (s.hand) {
      const inHand = me && me.seat !== null && s.hand.players.some((p) => p.seat === me.seat && p.id === me.id);
      if (inHand) hand = viewFor(s.hand, me!.seat, "self");
      else {
        const spectatorAll =
          me?.seat == null &&
          (s.settings.spectatorCards === "live" || (s.settings.spectatorCards === "after" && s.hand.complete));
        hand = viewFor(s.hand, null, spectatorAll ? "all" : "self");
      }
    }
    const members: MemberView[] = Object.values(s.members).map((m) => ({
      id: m.id,
      name: m.name,
      avatar: m.avatar,
      seat: m.seat,
      stack: m.stack,
      connected: m.connected,
      isHost: s.hostId === m.id,
      isBot: m.isBot,
      sittingOut: m.sittingOut,
      timeBank: m.timeBank,
      rebuys: m.rebuys,
      busted: m.busted,
    }));
    return {
      code: s.code,
      you: me?.id ?? null,
      settings: s.settings,
      members,
      seats: s.seats.slice(0, s.settings.maxSeats),
      status: s.status,
      handNo: s.handNo,
      hand,
      turn: s.turn ? { seat: s.turn.seat, endsAt: s.turn.endsAt, total: s.turn.total, usingTimeBank: s.turn.usingTimeBank } : null,
      nextHandAt: s.nextHandAt,
      awaitingNext: s.awaitingNext,
      shown: s.shown,
      rabbit: s.rabbit,
      lastWinners: s.lastWinners,
      ledger: s.settings.ledger ? this.ledger() : null,
      stats: s.stats,
      endAfterThisHand: s.endAfterThisHand,
      serverNow: this.deps.now(),
    };
  }

  broadcast() {
    const events = this.pending;
    this.pending = [];
    for (const [conn, id] of this.conns) {
      if (!id) continue;
      this.deps.io.send(conn, { t: "state", view: this.view(id), events });
    }
  }
}

/** Who pays whom: greedy matching of the biggest debtor with the biggest creditor. */
export function settle(rows: LedgerRow[]): Transfer[] {
  const debt = rows.filter((r) => r.net < 0).map((r) => ({ name: r.name, amt: -r.net })).sort((a, b) => b.amt - a.amt);
  const cred = rows.filter((r) => r.net > 0).map((r) => ({ name: r.name, amt: r.net })).sort((a, b) => b.amt - a.amt);
  const out: Transfer[] = [];
  let i = 0;
  let j = 0;
  while (i < debt.length && j < cred.length) {
    const amt = Math.min(debt[i].amt, cred[j].amt);
    if (amt > 0) out.push({ from: debt[i].name, to: cred[j].name, amount: amt });
    debt[i].amt -= amt;
    cred[j].amt -= amt;
    if (debt[i].amt === 0) i++;
    if (cred[j].amt === 0) j++;
  }
  return out;
}

/** A simple, readable dev bot: tight-aggressive with good hands, careful otherwise. */
export function botDecision(hand: HandState, random: () => number): Action {
  const l = legalActions(hand)!;
  const p = hand.players.find((x) => x.seat === l.seat)!;
  let strength: number;
  if (hand.board.length === 0) {
    const [a, b] = p.hole.map(rankOf).sort((x, y) => y - x);
    const pair = a === b;
    const suited = suitOf(p.hole[0]) === suitOf(p.hole[1]);
    strength = pair ? 0.6 + a / 40 : (a + b) / 30 + (suited ? 0.06 : 0) + (a - b <= 2 ? 0.04 : 0);
  } else {
    const cat = evaluate([...p.hole, ...hand.board]).category;
    strength = [0.25, 0.55, 0.75, 0.85, 0.9, 0.92, 0.95, 0.98, 1][cat];
  }
  strength += (random() - 0.5) * 0.2;
  const pot = hand.players.reduce((a, x) => a + x.total, 0);
  if (l.canRaise && strength > 0.72 && random() < 0.55) {
    const target = Math.round(hand.currentBet + pot * (0.5 + random() * 0.5));
    return { type: "raise", to: Math.max(l.minTo, Math.min(l.maxTo, target)) };
  }
  if (l.canCheck) return { type: "check" };
  const price = l.callAmount / Math.max(1, pot + l.callAmount);
  if (strength > price + 0.25 || l.callAmount <= hand.config.bigBlind) return { type: "call" };
  return { type: "fold" };
}
