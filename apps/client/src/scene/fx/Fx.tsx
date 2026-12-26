// Chat bubbles and emotes over seats, and throwables that arc from one seat to another. Each throwable
// has its own flight, impact effect and sounds (shared/emotes.ts THROW_STYLE, audio/emoteSfx.ts); all
// of it is HTML and a 2D particle layer over the canvas (no draw calls). The plane: PlaneStrike.tsx. If you are the target, messy ones also splat your screen.
import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useFrame, useThree } from "@react-three/fiber";
import { Label } from "../Label";
import * as THREE from "three";
import { landSound, launchSound } from "../../audio/emoteSfx";
import { useStage } from "../../state/stage";
import { onFx, useApp, type FxEvent } from "../../state/store";
import { useUi } from "../../state/ui";
import { EMOTE_STYLE, emoteMs, THROW_ICON, THROW_STYLE, type Emote, type Impact, type Throwable } from "../../shared/emotes";
import { PALETTE } from "../theme";
import { EmotePop } from "./EmotePop";
import { blast, confetti, sparkles, splash } from "./particles";
import { PlaneStrike } from "./PlaneStrike";
import { shakeScreen, toScreen } from "./screen";
import { heroLayout } from "../../layout/framing";
import { CAMERA_HOME, type SeatSpot } from "../../layout/layout";

interface Live extends FxEvent {
  until: number;
}

const CALLOUT: Record<Impact, string> = {
  splat: "SPLAT!",
  crack: "CRACK!",
  pie: "SPLOOSH!",
  stink: "PFFFT!",
  boom: "BOOM!",
  crash: "KABOOM!",
  petals: "AWW!",
  smooch: "MWAH!",
  party: "WOOO!",
};
/** How long the impact stays on screen (ms). */
const HOLD: Partial<Record<Impact, number>> = { stink: 2600, boom: 1800, petals: 2200 };
/** Messy ones that also hit your own screen when you are the target. */
const SCREEN_SPLAT = new Set<Impact>(["splat", "crack", "pie", "stink"]);
/** Explosions: a flash and a shake when you are the target. */
const SCREEN_BLAST = new Set<Impact>(["boom", "crash"]);

/** What sprays off the hit (particles.ts). The plane brings its own. */
function spray(item: Throwable, x: number, y: number) {
  const c = THROW_STYLE[item].color;
  switch (THROW_STYLE[item].impact) {
    case "boom":
      return blast(x, y, 1);
    case "party":
      return confetti(x, y);
    case "petals":
    case "smooch":
      return sparkles(x, y, [c, PALETTE.coralText, PALETTE.goldHi], 26, 0.6);
    case "crack":
      return splash(x, y, [c, PALETTE.ivory, PALETTE.gold]);
    default:
      return splash(x, y, [c, c, PALETTE.ivory], 40);
  }
}

function Burst({ item, below }: { item: Throwable; below: boolean }) {
  const st = THROW_STYLE[item];
  const bits = useMemo(() => {
    const n = SCREEN_BLAST.has(st.impact) ? 0 : st.impact === "stink" ? 6 : 8; // a blast is all particles
    return Array.from({ length: n }, (_, i) => {
      const a = (i / n) * Math.PI * 2 + Math.random() * 0.5;
      const r = 40 + Math.random() * 45;
      return {
        icon: st.bits[i % st.bits.length],
        style: {
          "--dx": `${Math.cos(a) * r}px`,
          "--dy": `${Math.sin(a) * r * 0.7 - 20}px`,
          "--r": `${Math.round(Math.random() * 540 - 270)}deg`,
          "--d": `${Math.random() * 0.15 + (st.impact === "stink" ? i * 0.12 : 0)}s`,
          "--s": `${0.6 + Math.random() * 0.6}`,
        } as React.CSSProperties,
      };
    });
  }, [st]);
  return (
    <div className={`impact impact-${st.impact}${below ? " below" : ""}`} style={{ "--c": st.color } as React.CSSProperties}>
      <div className="impact-blob" />
      {SCREEN_BLAST.has(st.impact) && <div className="impact-ring" />}
      {st.stain && <div className="impact-stain">{st.stain}</div>}
      {bits.map((b, i) => (
        <span key={i} className={`bit${st.impact === "stink" && i % 2 === 1 ? " rise" : ""}`} style={b.style}>
          {b.icon}
        </span>
      ))}
      <div className="impact-callout">{CALLOUT[st.impact]}</div>
    </div>
  );
}

/** Your own screen gets hit: a big splash with drips, or a flash and a shake for the bomb. */
function ScreenHit({ item }: { item: Throwable }) {
  const st = THROW_STYLE[item];
  const blobs = useMemo(
    () =>
      Array.from({ length: 3 }, () => ({
        left: `${20 + Math.random() * 60}%`,
        top: `${15 + Math.random() * 50}%`,
        "--s": `${0.7 + Math.random() * 0.7}`,
        "--r": `${Math.round(Math.random() * 360)}deg`,
      })) as React.CSSProperties[],
    [],
  );
  return createPortal(
    <div className={`screen-hit screen-${st.impact}`} style={{ "--c": st.color } as React.CSSProperties}>
      {SCREEN_BLAST.has(st.impact) ? (
        <div className="screen-flash" />
      ) : (
        blobs.map((b, i) => (
          <div key={i} className="screen-blob" style={b}>
            <span>{i === 0 ? THROW_ICON[item] : st.bits[0]}</span>
            <i />
            <i />
            <i />
          </div>
        ))
      )}
    </div>,
    document.body,
  );
}

/** Where a throw is at time k (0..1): straight from → to, lifted on an arc. */
function pathAt(from: THREE.Vector3, to: THREE.Vector3, k: number, arc: number, out: THREE.Vector3) {
  return out.lerpVectors(from, to, k).setY(out.y + Math.sin(Math.PI * k) * arc);
}

function Projectile({ from, to, item, atMe, onDone }: { from: THREE.Vector3; to: THREE.Vector3; item: Throwable; atMe: boolean; onDone: () => void }) {
  const st = THROW_STYLE[item];
  const group = useRef<THREE.Group>(null!);
  const t = useRef(0);
  const [landed, setLanded] = useState(false);
  const camera = useThree((s) => s.camera);
  const size = useThree((s) => s.size);
  // A seat near the top of the screen gets its callout under the hit, clear of the top bar.
  const below = useMemo(() => to.clone().project(camera).y > 0.55, [to, camera]);
  const launched = useRef(false);
  useEffect(() => {
    if (launched.current) return;
    launched.current = true;
    launchSound(item, st.time);
  }, [item, st.time]);
  useFrame((_, dt) => {
    if (landed) return;
    t.current = Math.min(1, t.current + dt / st.time);
    const k = t.current;
    pathAt(from, to, k, st.arc, group.current.position);
    if (k >= 1) {
      setLanded(true);
      landSound(item);
      spray(item, ...toScreen(to, camera, size));
      if (SCREEN_BLAST.has(st.impact)) shakeScreen(atMe);
      setTimeout(onDone, HOLD[st.impact] ?? 1500);
    }
  });
  return (
    <group ref={group} position={from}>
      <Label center zIndexRange={[45, 40]}>
        {landed ? (
          <div className="impact-wrap">
            <div className={`projectile landed l-${st.impact}`}>{THROW_ICON[item]}</div>
            <Burst item={item} below={below} />
            {atMe && (SCREEN_SPLAT.has(st.impact) || SCREEN_BLAST.has(st.impact)) && <ScreenHit item={item} />}
          </div>
        ) : (
          <div className={`projectile fly-${st.flight}`}>
            {THROW_ICON[item]}
            {st.flight === "fizz" && <span className="fuse">✨</span>}
          </div>
        )}
      </Label>
    </group>
  );
}

/** A shower of gold over whoever just won the pot. */
function WinBurst({ spots }: { spots: SeatSpot[] }) {
  const camera = useThree((s) => s.camera);
  const size = useThree((s) => s.size);
  useEffect(
    () =>
      useStage.subscribe((st, prev) => {
        if (!st.award || st.award === prev.award || useUi.getState().reduceMotion) return;
        for (const seat of st.award.seats) if (spots[seat]) sparkles(...toScreen(spots[seat].badgeAbove, camera, size), [PALETTE.gold, PALETTE.goldHi, PALETTE.heroLight], 34, 0.55);
      }),
    [spots, camera, size],
  );
  return null;
}

/** Your own emote during a hand: above your pod, beside your cards, never over them. */
const besideHero = (_el: object, _cam: object, size: { width: number; height: number }) => {
  const { plate } = heroLayout(size.width, size.height);
  return [plate.x - 8, plate.y - 100];
};

const accentOf = (id: string) => useApp.getState().view?.members.find((m) => m.id === id)?.avatar.accentColor ?? PALETTE.brass;

export function Fx({ spots, mySeat }: { spots: SeatSpot[]; mySeat: number | null }) {
  const [live, setLive] = useState<Live[]>([]);
  const overview = useStage((s) => s.overview);
  useEffect(
    () =>
      onFx((f) => {
        if (f.kind === "emote" && !(f.value in EMOTE_STYLE)) return; // sent by a newer version of the game
        const until = performance.now() + (f.kind === "emote" ? emoteMs(f.value as Emote) : 5000);
        setLive((l) => [...l.filter((x) => !(x.kind === f.kind && x.from === f.from && f.kind !== "throw")).slice(-12), { ...f, until }]);
        if (f.kind !== "throw") setTimeout(() => setLive((l) => l.filter((x) => x.id !== f.id)), until - performance.now());
      }),
    [],
  );
  // Where a seat's bubble goes. Your own seat's bubble floats near the camera edge of the table.
  const pod = (seat: number) => (overview ? spots[seat].badgeAbove : spots[seat].badge).clone();
  const anchor = (seat: number | null) => {
    if (seat === null || !spots[seat]) return CAMERA_HOME.target.clone().setY(0.4);
    if (seat === mySeat) return spots[seat].cards.clone().addScaledVector(spots[seat].normal, 0.2).setY(0.35);
    return pod(seat).setY(0.16);
  };
  return (
    <group>
      <WinBurst spots={spots} />
      {live.map((f) => {
        if (f.kind === "throw") {
          // Land on the target's badge itself (your own seat: near your cards), so the hit reads as on them.
          const t = f.target;
          const to = t === undefined || !spots[t] ? null : t === mySeat ? anchor(t).setY(0.3) : pod(t);
          if (!to) return null;
          const from = f.fromSeat !== null ? anchor(f.fromSeat) : new THREE.Vector3(0, 1.2, 2);
          const item = (f.value in THROW_STYLE ? f.value : "tomato") as Throwable;
          const atMe = mySeat !== null && f.target === mySeat;
          const done = () => setLive((l) => l.filter((x) => x.id !== f.id));
          if (item === "plane") return <PlaneStrike key={f.id} from={from} to={to} atMe={atMe} onDone={done} />;
          return (
            <Projectile
              key={f.id}
              from={from}
              to={to}
              item={item}
              atMe={atMe}
              onDone={done}
            />
          );
        }
        if (f.fromSeat === null) return null;
        return (
          <Label key={f.id} position={anchor(f.fromSeat)} center zIndexRange={[35, 25]} calculatePosition={f.kind === "emote" && f.fromSeat === mySeat && !overview ? besideHero : undefined}>
            {f.kind === "chat" ? <div className="bubble">{f.value}</div> : <EmotePop emote={f.value as Emote} accent={accentOf(f.from)} />}
          </Label>
        );
      })}
    </group>
  );
}
