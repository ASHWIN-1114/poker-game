// Everything drawn over the 3D table: top bar, waiting/start panel, your seat controls,
// buy-in and rebuy dialogs, the hand result banner, toasts, chat and emotes.
import { T } from "@poker/protocol";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { getMix, onMix, play, setMix, type Bus, type Mix } from "../audio/sfx";
import { serverNow, useApp } from "../state/store";
import { useStage } from "../state/stage";
import { useUi } from "../state/ui";
import { ActionBar } from "./ActionBar";
import { Chat, EmoteBar } from "./Chat";
import { banter } from "../shared/banter";
import { fmt } from "../shared/format";
import { HostPanel, LedgerPanel } from "./HostPanel";
import { useClickAway } from "./useClickAway";
import { Hints } from "./Hints";
import { SlidersIcon, SpeakerIcon } from "./icons";
import { goHome } from "../shared/nav";
import { beatIndex } from "../shared/hudMotion";

/** How long the result banner takes to leave (matches .banner.out in styles.css). */
const BANNER_OUT_MS = 320;

function TopBar() {
  const view = useApp((s) => s.view);
  const status = useApp((s) => s.status);
  const leave = useApp((s) => s.leaveRoom);
  const [copied, setCopied] = useState(false);
  if (!view) return null;
  const me = view.members.find((m) => m.id === view.you);
  const link = `${location.origin}${location.pathname}?room=${view.code}`;
  return (
    <div className="topbar">
      <div className="brand">
        <span className="brand-mark" aria-hidden />
        Tucker Poker
      </div>
      <button
        className="room-code"
        title="Copy invite link"
        onClick={() => {
          void navigator.clipboard?.writeText(link);
          setCopied(true);
          setTimeout(() => setCopied(false), 1500);
        }}
      >
        Room <b>{view.code}</b> <span className="muted">{copied ? "link copied!" : "copy invite link"}</span>
      </button>
      <span className={`conn ${status}`}>{status === "open" ? "" : status === "reconnecting" ? "Reconnecting…" : status}</span>
      <div className="spacer" />
      <span className="muted blinds">
        {view.settings.betting} · {fmt(view.settings.smallBlind)}/{fmt(view.settings.bigBlind)}
        {view.handNo > 0 && ` · hand #${view.handNo}`}
        {view.status === "paused" && " · paused"}
      </span>
      <SoundMenu />
      <ComfortMenu />
      <SeatMenu />
      <button className="btn ghost" onClick={() => useUi.getState().set({ profileOpen: true })}>
        Profile
      </button>
      {view.ledger && (
        <button className="btn ghost" onClick={() => useUi.getState().set({ ledgerOpen: !useUi.getState().ledgerOpen, hostOpen: false })}>
          Ledger
        </button>
      )}
      {me?.isHost && (
        <button className="btn" onClick={() => useUi.getState().set({ hostOpen: !useUi.getState().hostOpen, ledgerOpen: false })}>
          Host
        </button>
      )}
      <button
        className="btn ghost"
        onClick={() => {
          leave();
          goHome();
        }}
        title="Leave the room"
      >
        Leave
      </button>
    </div>
  );
}

function CenterNotice() {
  const [quip] = useState(() => banter("waiting"));
  const view = useApp((s) => s.view);
  const send = useApp((s) => s.send);
  if (!view) return null;
  const me = view.members.find((m) => m.id === view.you);
  const seated = view.seats.filter(Boolean).length;
  if (view.status === "paused")
    return (
      <div className="notice panel">
        <h2>Paused</h2>
        <p className="muted">{me?.isHost ? "Resume from Host controls." : "The host paused the game."}</p>
        {me?.isHost && (
          <button className="btn primary" onClick={() => send({ t: "host", op: "resume" })}>
            Resume
          </button>
        )}
      </div>
    );
  if (view.status !== "waiting" && view.status !== "ended") return null;
  const st = view.settings;
  const free = view.seats.findIndex((id, i) => !id && i < st.maxSeats);
  // One clear way in (Y12 round 2): a big button that takes the first free seat with the usual
  // buy-in. The "+" spots round the table still pick a particular seat.
  const sitDown = () => send({ t: "sit", seat: free, buyIn: Math.min(st.maxBuyIn, Math.max(st.minBuyIn, st.startingStack)) });
  return (
    <div className="notice panel">
      <h2>{view.status === "ended" ? "Game over" : "Pull up a chair!"}</h2>
      {me?.seat == null && free !== -1 && (
        <>
          <button className="btn primary big sit-down" onClick={sitDown}>
            Take a seat
          </button>
          <p className="muted small">or tap a glowing + seat on the table</p>
        </>
      )}
      {me?.seat == null && free === -1 && <p>The table is full; you're watching.</p>}
      {me?.isHost ? (
        <>
          <p className="muted">{seated < 2 ? "You need at least 2 players. Invite friends or add a bot." : `${seated} players seated.`}</p>
          <div className="btn-row center">
            <button className="btn" onClick={() => send({ t: "host", op: "addBot" })}>
              Add bot
            </button>
            <button className="btn" disabled={seated < 2} title="Seat everyone in a random order" onClick={() => send({ t: "host", op: "shuffleSeats" })}>
              Shuffle seats
            </button>
            <button className="btn primary" disabled={seated < 2} onClick={() => send({ t: "host", op: "start" })}>
              Start game
            </button>
          </div>
        </>
      ) : (
        <p className="muted">
          Waiting for the host to start…
          <br />
          {quip}
        </p>
      )}
    </div>
  );
}

function BuyInDialog() {
  const seat = useUi((s) => s.buyInSeat);
  const view = useApp((s) => s.view);
  const send = useApp((s) => s.send);
  const [amount, setAmount] = useState(0);
  useEffect(() => {
    if (seat !== null && view) setAmount(Math.min(view.settings.maxBuyIn, Math.max(view.settings.minBuyIn, view.settings.startingStack)));
  }, [seat]); // eslint-disable-line react-hooks/exhaustive-deps
  if (seat === null || !view) return null;
  const s = view.settings;
  const close = () => useUi.getState().set({ buyInSeat: null });
  return (
    <div className="modal-back" onClick={close}>
      <div className="modal panel" onClick={(e) => e.stopPropagation()}>
        <h2>Sit at seat {seat + 1}</h2>
        <p className="muted">
          Buy in between {fmt(s.minBuyIn)} and {fmt(s.maxBuyIn)} chips.
        </p>
        <input
          className="slider"
          type="range"
          min={s.minBuyIn}
          max={s.maxBuyIn}
          step={Math.max(1, s.bigBlind)}
          value={amount}
          style={{ "--fill": `${s.maxBuyIn > s.minBuyIn ? ((amount - s.minBuyIn) / (s.maxBuyIn - s.minBuyIn)) * 100 : 100}%` } as CSSProperties}
          onChange={(e) => setAmount(Number(e.target.value))}
        />
        <div className="big-num">{fmt(amount)}</div>
        <div className="btn-row center">
          <button className="btn ghost" onClick={close}>
            Cancel
          </button>
          <button
            className="btn primary"
            onClick={() => {
              send({ t: "sit", seat, buyIn: amount });
              play("chips");
              close();
            }}
          >
            Sit down
          </button>
        </div>
      </div>
    </div>
  );
}

/** Rebuy rules shared by the seat menu and the busted prompt. */
function useSeat() {
  const view = useApp((s) => s.view);
  if (!view) return null;
  const me = view.members.find((m) => m.id === view.you);
  if (!me || me.seat === null) return null;
  const s = view.settings;
  const canRebuy = s.rebuys !== "never" && (s.rebuys === "anytime" || me.stack === 0) && me.stack < s.maxBuyIn && (s.maxRebuys === 0 || me.rebuys < s.maxRebuys);
  return { view, me, s, canRebuy };
}

function RebuyButton({ primary, label }: { primary?: boolean; label: string }) {
  const seat = useSeat();
  const send = useApp((s) => s.send);
  const [rebuy, setRebuy] = useState<number | null>(null);
  if (!seat?.canRebuy) return null;
  const { me, s } = seat;
  if (rebuy === null)
    return (
      <button className={`btn${primary ? " primary" : " ghost"}`} onClick={() => setRebuy(Math.max(s.minBuyIn, Math.min(s.maxBuyIn - me.stack, s.startingStack)))}>
        {label}
      </button>
    );
  return (
    <span className="rebuy-row">
      <input type="number" min={1} max={s.maxBuyIn - me.stack} value={rebuy} onChange={(e) => setRebuy(Math.trunc(Number(e.target.value)))} />
      <button
        className="btn primary small"
        onClick={() => {
          send({ t: "rebuy", amount: rebuy });
          setRebuy(null);
        }}
      >
        Add chips
      </button>
      <button className="btn ghost small" onClick={() => setRebuy(null)}>
        ✕
      </button>
    </span>
  );
}

/** Top-bar menu for things you do to your seat between hands: top up, sit out, stand up. */
const BUSES: [Bus, string][] = [
  ["effects", "Effects"],
  ["music", "Music"],
];

/** Sound: mute plus one slider per bus (effects, music cues), saved on this device. */
function SoundMenu() {
  const [mix, setLocal] = useState<Mix>(getMix());
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => onMix(setLocal), []);
  useEffect(() => {
    if (!open) return;
    // Close on a click outside (not on mouse-leave: that would close it mid-drag on a slider).
    const away = (e: PointerEvent) => !box.current?.contains(e.target as Node) && setOpen(false);
    window.addEventListener("pointerdown", away);
    return () => window.removeEventListener("pointerdown", away);
  }, [open]);
  const silent = mix.muted || (mix.effects === 0 && mix.music === 0);
  return (
    <div className="menu" ref={box}>
      <button className={`btn ghost icon${open ? " on" : ""}`} onClick={() => setOpen(!open)} title="Sound" aria-label="Sound">
        <SpeakerIcon off={silent} />
      </button>
      {open && (
        <div className="menu-pop panel sound-pop">
          <label className="sound-row">
            <span>Mute all</span>
            <input type="checkbox" checked={mix.muted} onChange={(e) => setMix({ muted: e.target.checked })} />
          </label>
          {BUSES.map(([bus, label]) => (
            <label key={bus} className={`sound-row${mix.muted ? " dim" : ""}`}>
              <span>{label}</span>
              <input type="range" min={0} max={1} step={0.05} value={mix[bus]} aria-label={`${label} volume`} onChange={(e) => setMix({ [bus]: Number(e.target.value) })} />
              <span className="muted pct">{Math.round(mix[bus] * 100)}</span>
            </label>
          ))}
        </div>
      )}
    </div>
  );
}

/** Comfort (J.7): reduce motion (starts from the system setting) and screen shake, saved on this device. */
function ComfortMenu() {
  const reduceMotion = useUi((s) => s.reduceMotion);
  const shake = useUi((s) => s.shake);
  const fourColor = useUi((s) => s.fourColor);
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => !box.current?.contains(e.target as Node) && setOpen(false);
    window.addEventListener("pointerdown", away);
    return () => window.removeEventListener("pointerdown", away);
  }, [open]);
  const set = useUi.getState().setComfort;
  return (
    <div className="menu" ref={box}>
      <button className={`btn ghost icon${open ? " on" : ""}`} onClick={() => setOpen(!open)} title="Display and motion" aria-label="Display and motion settings">
        <SlidersIcon />
      </button>
      {open && (
        <div className="menu-pop panel sound-pop comfort-pop">
          <label className="sound-row" title="Diamonds blue, clubs green">
            <span>4-colour deck</span>
            <input type="checkbox" checked={fourColor} onChange={(e) => useUi.getState().setFourColor(e.target.checked)} />
          </label>
          <label className="sound-row">
            <span>Reduce motion</span>
            <input type="checkbox" checked={reduceMotion} onChange={(e) => set({ reduceMotion: e.target.checked })} />
          </label>
          <label className={`sound-row${reduceMotion ? " dim" : ""}`} title={reduceMotion ? "Off while motion is reduced" : undefined}>
            <span>Screen shake</span>
            <input type="checkbox" checked={shake && !reduceMotion} disabled={reduceMotion} onChange={(e) => set({ shake: e.target.checked })} />
          </label>
        </div>
      )}
    </div>
  );
}

function SeatMenu() {
  const seat = useSeat();
  const send = useApp((s) => s.send);
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useClickAway(box, open, () => setOpen(false));
  if (!seat) return null;
  const { view, me } = seat;
  const complete = !view.hand || view.hand.complete;
  return (
    <div className="menu" ref={box}>
      <button className={`btn ghost${open ? " on" : ""}${me.sittingOut ? " warn" : ""}`} onClick={() => setOpen(!open)}>
        {me.sittingOut ? "Sitting out" : "Seat"} ▾
      </button>
      {open && (
        <div className="menu-pop panel" onMouseLeave={() => setOpen(false)}>
          {!me.busted && <RebuyButton label="Top up chips" />}
          {!me.busted && (
            <button
              className="btn ghost"
              onClick={() => {
                send({ t: "sitOut", value: !me.sittingOut });
                setOpen(false);
              }}
            >
              {me.sittingOut ? "I'm back" : "Sit out"}
            </button>
          )}
          <button
            className="btn ghost"
            onClick={() => {
              if (complete || confirm("Stand up? You will fold this hand.")) send({ t: "stand" });
              setOpen(false);
            }}
          >
            Stand up
          </button>
        </div>
      )}
    </div>
  );
}

/** Buttons that only make sense at one moment: after a hand, or when you're out of chips. They
 * share the bottom centre with the action bar, which is hidden at those moments. */
function SeatControls() {
  const seat = useSeat();
  const send = useApp((s) => s.send);
  if (!seat) return null;
  const { view, me, s } = seat;
  const hand = view.hand;
  const inHand = hand?.players.some((p) => p.seat === me.seat);
  const canShow = s.allowShowCards && hand?.complete && inHand && !hand.revealed.some((r) => r.seat === me.seat) && !view.shown.some((x) => x.seat === me.seat);
  // A hand won before the river: turn the rest of the board over, just to see (host setting rabbitHunt).
  const canRabbit = s.rabbitHunt && !!hand?.complete && hand.board.length < 5 && !view.rabbit;
  const sittingOut = me.sittingOut && !me.busted;
  // Host setting autoNextHand off: the table waits for the host after each hand.
  const waiting = view.awaitingNext && view.status === "playing";
  if (!canShow && !canRabbit && !me.busted && !sittingOut && !waiting) return null;
  return (
    <div className="seat-controls">
      {waiting &&
        (me.isHost ? (
          <button className="btn primary" onClick={() => send({ t: "host", op: "nextHand" })}>
            Deal next hand
          </button>
        ) : (
          <span className="busted-note">Waiting for the host to deal…</span>
        ))}
      {canShow && (
        <button className="btn" onClick={() => send({ t: "show" })}>
          Show cards
        </button>
      )}
      {canRabbit && (
        <button className="btn" onClick={() => send({ t: "rabbit" })} title="Turn the rest of the board over, just to see what would have come">
          Show the rest
        </button>
      )}
      {me.busted && <span className="busted-note">You're out of chips.</span>}
      {me.busted && <RebuyButton primary label="Rebuy" />}
      {sittingOut && (
        <button className="btn primary" onClick={() => send({ t: "sitOut", value: false })}>
          I'm back
        </button>
      )}
    </div>
  );
}

function ResultBanner() {
  const banner = useStage((s) => s.banner);
  const [shown, setShown] = useState(banner);
  const [leaving, setLeaving] = useState(false);
  useEffect(() => {
    // A new hand clears the stage's banner: never let the old result sit over the next deal.
    setLeaving(false);
    if (!banner) return setShown(null);
    setShown(banner);
    const out = setTimeout(() => setLeaving(true), T.banner - BANNER_OUT_MS);
    const t = setTimeout(() => setShown(null), T.banner);
    return () => {
      clearTimeout(out);
      clearTimeout(t);
    };
  }, [banner]);
  // Lower edge just above the board, so it never sits on a far seat (scene publishes bannerY).
  const y = useUi((s) => s.bannerY);
  if (!shown) return null;
  return (
    <div key={shown.id} className={`banner tier-${Math.min(shown.tier, 9)}${leaving ? " out" : ""}`} style={y ? { top: y } : undefined}>
      <div className="banner-title">{shown.title}</div>
      {shown.sub && <div className="banner-sub">{shown.sub}</div>}
    </div>
  );
}

function Toasts() {
  const toasts = useApp((s) => s.toasts);
  return (
    <div className="toasts" role="status" aria-live="polite">
      {toasts.filter((t) => !t.at).map((t) => (
        <div key={t.id} className={`toast ${t.kind}${t.out ? " out" : ""}`}>
          {t.text}
        </div>
      ))}
    </div>
  );
}

/** Chime, tab title and (when hidden) a notification when it becomes your turn. */
function TurnAlert() {
  const myTurn = useApp((s) => {
    const me = s.view?.members.find((m) => m.id === s.you);
    return !!me && me.seat !== null && s.view?.turn?.seat === me.seat;
  });
  const prev = useRef(false);
  useEffect(() => {
    if (myTurn && !prev.current) {
      play("turn");
      if (document.hidden && "Notification" in window && Notification.permission === "granted") new Notification("Your turn at Tucker Poker");
    }
    prev.current = myTurn;
    document.title = myTurn ? "● Your turn · Tucker Poker" : "Tucker Poker";
  }, [myTurn]);
  useEffect(() => {
    if ("Notification" in window && Notification.permission === "default") {
      const ask = () => void Notification.requestPermission();
      window.addEventListener("pointerdown", ask, { once: true });
      return () => window.removeEventListener("pointerdown", ask);
    }
  }, []);
  return null;
}

/** Timer heartbeat (J.6): a tick on each beat of the last 5 s of any turn, in step with the seat ring. */
function TimerTicks() {
  const turn = useApp((s) => s.view?.turn ?? null);
  const paused = useApp((s) => s.view?.status === "paused");
  useEffect(() => {
    if (!turn || paused) return;
    let last = beatIndex(turn.endsAt - serverNow());
    let raf = 0;
    const loop = () => {
      const left = turn.endsAt - serverNow();
      const b = beatIndex(left);
      if (b !== last && b >= 0) play("tick");
      last = b;
      if (left > 0) raf = requestAnimationFrame(loop);
    };
    // Sleep until the heartbeat starts rather than polling every frame of a long turn.
    const wait = setTimeout(() => (raf = requestAnimationFrame(loop)), Math.max(0, turn.endsAt - serverNow() - LOW_WAKE_MS));
    return () => {
      clearTimeout(wait);
      cancelAnimationFrame(raf);
    };
  }, [turn, paused]);
  return null;
}
/** Wake a little before the last 5 s so the first beat is on time. */
const LOW_WAKE_MS = 5200;

export function Hud() {
  // A side panel (host, ledger) opens where toasts live: move toasts to its left (plan 2.6).
  const panelOpen = useUi((s) => s.hostOpen || s.ledgerOpen);
  const reduceMotion = useUi((s) => s.reduceMotion);
  useEffect(() => void document.documentElement.classList.toggle("reduce-motion", reduceMotion), [reduceMotion]);
  return (
    <div className={`hud${panelOpen ? " panel-open" : ""}`}>
      <TopBar />
      <CenterNotice />
      <ResultBanner />
      <Toasts />
      {/* One strip at the bottom centre: the HUD-safe rectangle SAFE.actionBar in layout/framing.ts. */}
      <div className="bottom-center">
        <Chat />
        <div className="bottom-mid">
          <SeatControls />
          <ActionBar />
        </div>
        <EmoteBar />
      </div>
      <BuyInDialog />
      <HostPanel />
      <LedgerPanel />
      <TurnAlert />
      <TimerTicks />
      <Hints />
    </div>
  );
}
