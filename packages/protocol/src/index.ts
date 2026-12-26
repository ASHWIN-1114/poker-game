// Wire protocol between browser and room server. Every client message is validated with zod
// before it touches game state.
import { z } from "zod";
import type { HandEvent, HandView } from "@poker/engine";

/** Most seats at one table (decision 41: 12, down from 15, for readability and testing time). */
export const MAX_SEATS = 12;

// --- characters --------------------------------------------------------------------------

const hex = z.string().regex(/^#[0-9a-fA-F]{6}$/);

export const BODY = ["slim", "regular", "broad"] as const;
export const HEAD = ["round", "oval", "square", "pear"] as const;
export const EYES = ["round", "sleepy", "sharp", "happy"] as const;
export const BROWS = ["soft", "bold", "angry", "raised"] as const;
export const MOUTH = ["smile", "smirk", "flat", "grin"] as const;
export const EXTRAS = ["none", "freckles", "blush", "moustache", "beard"] as const;
export const HAIR = ["bald", "buzz", "side", "curly", "bun", "long", "mohawk", "afro"] as const;
export const HAT = ["none", "fedora", "cap", "beanie", "cowboy", "tophat", "visor"] as const;
export const OUTFIT = ["waistcoat", "suit", "hoodie", "sweater", "hawaiian"] as const;
export const ACCESSORY = ["none", "glasses", "sunglasses", "earrings", "bowtie", "necklace"] as const;
export const SKIN_TONES = ["#F6D7C3", "#EBC0A0", "#D9A27E", "#C68A63", "#A86F4C", "#8A5638", "#6B402A", "#4E2D1F"];

export const AvatarSchema = z.object({
  body: z.enum(BODY),
  skin: z.number().int().min(0).max(SKIN_TONES.length - 1),
  head: z.enum(HEAD),
  eyes: z.enum(EYES),
  eyeColor: hex,
  brows: z.enum(BROWS),
  mouth: z.enum(MOUTH),
  extras: z.enum(EXTRAS),
  hair: z.enum(HAIR),
  hairColor: hex,
  hat: z.enum(HAT),
  outfit: z.enum(OUTFIT),
  outfitColor: hex,
  accentColor: hex,
  accessory: z.enum(ACCESSORY),
});
export type Avatar = z.infer<typeof AvatarSchema>;

export const avatarKey = (a: Avatar) => JSON.stringify(Object.keys(a).sort().map((k) => a[k as keyof Avatar]));

// --- settings ----------------------------------------------------------------------------

export const SettingsSchema = z.object({
  betting: z.enum(["NL", "PL", "FL"]),
  smallBlind: z.number().int().min(1).max(1_000_000),
  bigBlind: z.number().int().min(2).max(2_000_000),
  ante: z.number().int().min(0).max(1_000_000),
  anteType: z.enum(["none", "each", "bb"]),
  startingStack: z.number().int().min(1).max(100_000_000),
  minBuyIn: z.number().int().min(1).max(100_000_000),
  maxBuyIn: z.number().int().min(1).max(100_000_000),
  rebuys: z.enum(["anytime", "busted", "never"]),
  maxRebuys: z.number().int().min(0).max(1000),
  actionTime: z.number().int().min(5).max(300),
  timeBank: z.number().int().min(0).max(600),
  timeBankRefillHands: z.number().int().min(0).max(1000),
  sitOutAfterTimeouts: z.number().int().min(1).max(10),
  nextHandDelay: z.number().int().min(2).max(30),
  maxSeats: z.number().int().min(2).max(MAX_SEATS),
  spectatorsAllowed: z.boolean(),
  spectatorCards: z.enum(["none", "after", "live"]),
  ledger: z.boolean(),
  /** What one chip is worth in the ledger, in Indian rupees (0.1 = 10 paise). */
  rupeesPerChip: z.number().min(0.001).max(10_000),
  locked: z.boolean(),
  profanityFilter: z.boolean(),
  throwables: z.boolean(),
  /** Seconds each player waits between two emotes, and between two throws; 0 = no limit (see SPAM_MS). */
  emoteCooldown: z.number().int().min(0).max(600),
  throwCooldown: z.number().int().min(0).max(600),
  allowShowCards: z.boolean(),
  /** After a hand that ended before the river, anyone at the table may turn the rest of the board over ("Show the rest"). */
  rabbitHunt: z.boolean(),
  /** With `rabbitHunt`, turn the rest over by itself at the end of the hand instead of waiting for the button. */
  autoRabbit: z.boolean(),
  /** At the end of every hand, turn up every hand that was dealt (folded ones too) with its name. */
  showAllHands: z.boolean(),
  /** Deal the next hand by itself after `nextHandDelay`; off = wait for the host's "Deal next hand". */
  autoNextHand: z.boolean(),
  /** Each player sees the best hand they hold right now (their own cards + the board) by their seat. */
  showHandStrength: z.boolean(),
});
export type Settings = z.infer<typeof SettingsSchema>;

export const DEFAULT_SETTINGS: Settings = {
  betting: "NL",
  smallBlind: 5,
  bigBlind: 10,
  ante: 0,
  anteType: "none",
  startingStack: 1000,
  minBuyIn: 400,
  maxBuyIn: 2000,
  rebuys: "anytime",
  maxRebuys: 0,
  actionTime: 30,
  timeBank: 0, // off: when the ring runs out the player is checked or folded at once (the host can add a bank)
  timeBankRefillHands: 20,
  sitOutAfterTimeouts: 2,
  nextHandDelay: 5,
  maxSeats: 9,
  spectatorsAllowed: true,
  spectatorCards: "none",
  ledger: true,
  rupeesPerChip: 1,
  locked: false,
  profanityFilter: false,
  throwables: true,
  emoteCooldown: 2,
  throwCooldown: 5,
  allowShowCards: true,
  rabbitHunt: true,
  autoRabbit: false,
  showAllHands: true,
  autoNextHand: false,
  showHandStrength: true,
};

// --- client → server ------------------------------------------------------------------------

/** Even with no limit set, emotes and throws from one player are at least this far apart (flood guard). */
export const SPAM_MS = 500;
/** The wait after an emote or throw, in ms, for a cooldown setting in seconds. */
export const cooldownMs = (seconds: number) => Math.max(SPAM_MS, seconds * 1000);

export const EMOTES = [
  "wave", "laugh", "cry", "angry", "clap", "thumbs", "think", "cool", "shock", "sweat",
  "money", "poker", "fire", "skull", "eyes", "pray", "gg", "sleep", "clown", "crossed",
  "dab", "lgtv",
] as const;
export const THROWABLES = [
  "tomato", "egg", "pie", "poop", "bomb", "plane", "rose", "kiss", "confetti",
] as const;

const name = z.string().trim().min(1).max(18);

export const ClientMsg = z.discriminatedUnion("t", [
  z.object({ t: z.literal("join"), token: z.string().max(64).optional(), name, avatar: AvatarSchema }),
  z.object({ t: z.literal("profile"), name: name.optional(), avatar: AvatarSchema.optional() }),
  z.object({ t: z.literal("sit"), seat: z.number().int().min(0).max(14), buyIn: z.number().int().min(1) }),
  z.object({ t: z.literal("stand") }),
  z.object({ t: z.literal("sitOut"), value: z.boolean() }),
  z.object({ t: z.literal("rebuy"), amount: z.number().int().min(1) }),
  z.object({
    t: z.literal("act"),
    handNo: z.number().int(),
    action: z.discriminatedUnion("type", [
      z.object({ type: z.literal("fold") }),
      z.object({ type: z.literal("check") }),
      z.object({ type: z.literal("call") }),
      z.object({ type: z.literal("raise"), to: z.number().int().min(1) }),
    ]),
  }),
  z.object({ t: z.literal("show") }),
  z.object({ t: z.literal("rabbit") }),
  z.object({ t: z.literal("chat"), text: z.string().trim().min(1).max(140) }),
  z.object({ t: z.literal("emote"), emote: z.enum(EMOTES) }),
  z.object({ t: z.literal("throw"), item: z.enum(THROWABLES), target: z.number().int().min(0).max(14) }),
  z.object({ t: z.literal("settings"), patch: SettingsSchema.partial() }),
  z.object({
    t: z.literal("host"),
    op: z.enum(["start", "pause", "resume", "kick", "transfer", "adjust", "addBot", "removeBots", "endHandsAfterThis", "nextHand", "shuffleSeats"]),
    id: z.string().max(64).optional(),
    amount: z.number().int().min(-100_000_000).max(100_000_000).optional(),
  }),
  z.object({ t: z.literal("ping") }),
]);
export type ClientMsg = z.infer<typeof ClientMsg>;

// --- server → client -----------------------------------------------------------------------

export interface MemberView {
  id: string;
  name: string;
  avatar: Avatar;
  seat: number | null;
  stack: number;
  connected: boolean;
  isHost: boolean;
  isBot: boolean;
  sittingOut: boolean;
  /** Seconds of time bank left. */
  timeBank: number;
  /** Times this player bought chips again, sitting back down after busting included. */
  rebuys: number;
  /** Busted and waiting to rebuy. */
  busted: boolean;
}

export interface LedgerEntry {
  id: number;
  memberId: string;
  name: string;
  kind: "buyin" | "rebuy" | "cashout" | "adjust";
  amount: number;
  at: number;
}

export interface LedgerRow {
  memberId: string;
  name: string;
  buyIns: number;
  cashOuts: number;
  /** Chips still on the table, those bet in the current hand included (counted as cash-out if they left now). */
  onTable: number;
  net: number;
}

export interface Transfer {
  from: string;
  to: string;
  amount: number;
}

export interface SessionStats {
  hands: number;
  won: number;
  vpip: number;
  biggestPot: number;
  showdownsWon: number;
}

export interface RoomView {
  code: string;
  you: string | null;
  settings: Settings;
  members: MemberView[];
  /** seat index → member id */
  seats: (string | null)[];
  status: "waiting" | "playing" | "paused" | "ended";
  handNo: number;
  hand: HandView | null;
  /** Current turn deadline. */
  turn: { seat: number; endsAt: number; total: number; usingTimeBank: boolean } | null;
  nextHandAt: number | null;
  /** The hand is over and the host deals the next one by hand (`autoNextHand` off). */
  awaitingNext: boolean;
  /** Cards shown after a hand (by the player, or all of them with `showAllHands`), and the rabbit-hunt board. */
  shown: { seat: number; hole: string[]; handName: string | null }[];
  rabbit: string[] | null;
  lastWinners: { seat: number; amount: number; handName: string | null }[];
  ledger: { rows: LedgerRow[]; transfers: Transfer[]; entries: LedgerEntry[] } | null;
  stats: Record<string, SessionStats>;
  endAfterThisHand: boolean;
  serverNow: number;
}

export type RoomEvent =
  | HandEvent
  | { type: "handStart"; handNo: number }
  | { type: "joined"; id: string; name: string }
  | { type: "left"; id: string; name: string }
  | { type: "host"; id: string; name: string }
  | { type: "sat"; id: string; seat: number }
  | { type: "stood"; id: string; seat: number }
  | { type: "timeout"; seat: number }
  | { type: "show"; seat: number; hole: string[]; handName: string | null }
  | { type: "rabbit"; cards: string[] };

export type ServerMsg =
  | { t: "welcome"; you: string; token: string }
  | { t: "state"; view: RoomView; events: RoomEvent[] }
  | { t: "chat"; from: string; name: string; text: string; at: number }
  | { t: "emote"; from: string; seat: number | null; emote: (typeof EMOTES)[number] }
  | { t: "throw"; from: string; fromSeat: number | null; target: number; item: (typeof THROWABLES)[number] }
  | { t: "error"; message: string }
  | { t: "kicked" }
  | { t: "pong" };
export * from "./avatars";
export * from "./timing";
