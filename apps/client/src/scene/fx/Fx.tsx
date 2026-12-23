// Chat bubbles and emotes over seats, and throwables that arc from one seat to another. Each throwable
// has its own flight, impact effect and sounds (shared/emotes.ts THROW_STYLE, audio/throwSfx.ts); all
// of it is HTML over the canvas (no draw calls). If you are the target, messy ones also splat your screen.
import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useFrame, useThree } from "@react-three/fiber";
import { Label } from "../Label";
import * as THREE from "three";
import { play } from "../../audio/sfx";
import { throwImpact, throwLaunch } from "../../audio/throwSfx";
import { onFx, type FxEvent } from "../../state/store";
import { EMOTE_ICON, THROW_ICON, THROW_STYLE, type Impact, type Throwable } from "../../shared/emotes";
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
  crash: "CRASH!",
  petals: "AWW!",
  smooch: "MWAH!",
  party: "WOOO!",
};
/** How long the impact stays on screen (ms). */
const HOLD: Partial<Record<Impact, number>> = { stink: 2600, boom: 1600, crash: 2000, petals: 2200 };
/** Messy ones that also hit your own screen when you are the target. */
const SCREEN_SPLAT = new Set<Impact>(["splat", "crack", "pie", "stink"]);
/** Explosions: a flash and a shake when you are the target. */
const SCREEN_BLAST = new Set<Impact>(["boom", "crash"]);

function Burst({ item, below }: { item: Throwable; below: boolean }) {
  const st = THROW_STYLE[item];
  const bits = useMemo(() => {
    const blast = SCREEN_BLAST.has(st.impact);
    const n = blast ? 12 : st.impact === "stink" ? 6 : 10;
    return Array.from({ length: n }, (_, i) => {
      const a = (i / n) * Math.PI * 2 + Math.random() * 0.5;
      const r = 40 + Math.random() * 45 * (blast ? 1.6 : 1);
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
      {st.impact === "crash" && <div className="impact-smoke" />}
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
        <>
          <div className="screen-flash" />
          {st.impact === "crash" && <div className="screen-crash">💥</div>}
        </>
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

function Projectile({ from, to, item, atMe, onDone }: { from: THREE.Vector3; to: THREE.Vector3; item: Throwable; atMe: boolean; onDone: () => void }) {
  const st = THROW_STYLE[item];
  const group = useRef<THREE.Group>(null!);
  const t = useRef(0);
  const [landed, setLanded] = useState(false);
  const camera = useThree((s) => s.camera);
  // A seat near the top of the screen gets its callout under the hit, clear of the top bar.
  const below = useMemo(() => to.clone().project(camera).y > 0.55, [to, camera]);
  // The plane turns to face where it is going (screen space); the ✈️ glyph points up-right.
  const plane = useRef<HTMLDivElement>(null);
  const prev = useRef(new THREE.Vector3());
  const launched = useRef(false);
  useEffect(() => {
    if (launched.current) return;
    launched.current = true;
    throwLaunch(item, st.time);
  }, [item, st.time]);
  useFrame((_, dt) => {
    if (landed) return;
    t.current = Math.min(1, t.current + dt / st.time);
    const k = t.current;
    // Arc through 0..1 with its top at `peak`: an early peak means a steep dive at the end.
    const peak = st.peak ?? 0.5;
    const p = k < peak ? (0.5 * k) / peak : 0.5 + (0.5 * (k - peak)) / (1 - peak);
    prev.current.copy(group.current.position);
    group.current.position.lerpVectors(from, to, k);
    group.current.position.y += Math.sin(Math.PI * p) * st.arc;
    if (plane.current && k > 0) {
      const a = prev.current.clone().project(camera);
      const b = group.current.position.clone().project(camera);
      const deg = (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI;
      plane.current.style.transform = `rotate(${45 - deg}deg)`;
      plane.current.classList.toggle("burning", k > 0.45);
    }
    if (k >= 1) {
      setLanded(true);
      throwImpact(item);
      if (atMe && SCREEN_BLAST.has(st.impact)) {
        document.body.classList.remove("shake");
        void document.body.offsetWidth;
        document.body.classList.add("shake");
        setTimeout(() => document.body.classList.remove("shake"), 500);
      }
      setTimeout(onDone, HOLD[st.impact] ?? 1500);
    }
  });
  return (
    <group ref={group} position={from}>
      <Label center zIndexRange={[40, 30]}>
        {landed ? (
          <div className="impact-wrap">
            <div className={`projectile landed l-${st.impact}`}>{THROW_ICON[item]}</div>
            <Burst item={item} below={below} />
            {atMe && (SCREEN_SPLAT.has(st.impact) || SCREEN_BLAST.has(st.impact)) && <ScreenHit item={item} />}
          </div>
        ) : (
          <div className={`projectile fly-${st.flight}`}>
            {st.flight === "dive" ? (
              <div className="plane" ref={plane}>
                <span className="plane-body">{THROW_ICON[item]}</span>
                <span className="plane-fire">🔥</span>
                <span className="plane-smoke">💨</span>
                <span className="plane-smoke s2">💨</span>
              </div>
            ) : (
              THROW_ICON[item]
            )}
            {st.flight === "fizz" && <span className="fuse">✨</span>}
          </div>
        )}
      </Label>
    </group>
  );
}

export function Fx({ spots, mySeat }: { spots: SeatSpot[]; mySeat: number | null }) {
  const [live, setLive] = useState<Live[]>([]);
  useEffect(
    () =>
      onFx((f) => {
        const until = performance.now() + (f.kind === "chat" ? 5000 : 2600);
        setLive((l) => [...l.filter((x) => !(x.kind === f.kind && x.from === f.from && f.kind !== "throw")).slice(-12), { ...f, until }]);
        if (f.kind === "emote") play("pop");
        if (f.kind !== "throw") setTimeout(() => setLive((l) => l.filter((x) => x.id !== f.id)), until - performance.now());
      }),
    [],
  );
  // Where a seat's bubble goes. Your own seat's bubble floats near the camera edge of the table.
  const anchor = (seat: number | null) => {
    if (seat === null || !spots[seat]) return CAMERA_HOME.target.clone().setY(0.4);
    if (seat === mySeat) return spots[seat].cards.clone().addScaledVector(spots[seat].normal, 0.2).setY(0.35);
    return spots[seat].badge.clone().setY(spots[seat].badge.y + 0.16);
  };
  return (
    <group>
      {live.map((f) => {
        if (f.kind === "throw") {
          // Land on the target's badge itself (your own seat: near your cards), so the hit reads as on them.
          const t = f.target;
          const to = t === undefined || !spots[t] ? null : t === mySeat ? anchor(t).setY(0.3) : spots[t].badge.clone();
          if (!to) return null;
          const from = f.fromSeat !== null ? anchor(f.fromSeat) : new THREE.Vector3(0, 1.2, 2);
          const item = (f.value in THROW_STYLE ? f.value : "tomato") as Throwable;
          return (
            <Projectile
              key={f.id}
              from={from}
              to={to}
              item={item}
              atMe={mySeat !== null && f.target === mySeat}
              onDone={() => setLive((l) => l.filter((x) => x.id !== f.id))}
            />
          );
        }
        if (f.fromSeat === null) return null;
        return (
          <Label key={f.id} position={anchor(f.fromSeat)} center zIndexRange={[35, 25]}>
            {f.kind === "chat" ? <div className="bubble">{f.value}</div> : <div className="emote-pop">{EMOTE_ICON[f.value as keyof typeof EMOTE_ICON]}</div>}
          </Label>
        );
      })}
    </group>
  );
}
