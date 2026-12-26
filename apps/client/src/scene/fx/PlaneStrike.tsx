// The plane (F46): a little skyline pops up at the target, the plane leaves the thrower, swings out wide and
// comes in nose first, faster and faster, straight into the towers: one big blast right there, the towers
// come down, and two fuel tanks go up after it. The path is a curve in screen space and the plane always
// points along it, so it flies; it never spins. Sounds: audio/emoteSfx.ts (dive, crash).
import { useEffect, useRef, useState } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import type * as THREE from "three";
import { launchSound, landSound } from "../../audio/emoteSfx";
import { SAFE } from "../../layout/framing";
import { PlaneArt } from "../../shared/EmoteArt";
import { THROW_STYLE } from "../../shared/emotes";
import { Label } from "../Label";
import { blast, puff } from "./particles";
import { shakeScreen, toScreen } from "./screen";

const FLIGHT = THROW_STYLE.plane.time;
/** How long the ruins stay after the crash, ms. */
const AFTER_MS = 3000;
/** Height of the skyline, and how far up it the plane hits, px. */
const SKY = { h: 112, hit: 62 };

/** One tower: width, height and which windows are lit (a fixed pattern per tower). */
function Tower({ w, h, cls, seed }: { w: number; h: number; cls: string; seed: number }) {
  const cols = Math.floor((w - 6) / 8);
  const rows = Math.floor((h - 10) / 10);
  return (
    <svg className={`tower ${cls}`} width={w} height={h} viewBox={`0 0 ${w} ${h}`}>
      <rect className="tower-wall" x={1.5} y={1.5} width={w - 3} height={h} rx={3} />
      {Array.from({ length: cols * rows }, (_, i) => (
        <rect key={i} className={(i * 7 + seed * 5 + Math.floor(i / cols) * 3) % 5 < 3 ? "lit" : "unlit"} x={5 + (i % cols) * 8} y={7 + Math.floor(i / cols) * 10} width={5} height={6} rx={1} />
      ))}
    </svg>
  );
}

/** Four towers on a plinth. When hit, the tall one snaps (its top falls the way the plane was going). */
function Skyline({ hit, dir }: { hit: boolean; dir: number }) {
  return (
    <div className={`skyline${hit ? " hit" : ""}`} style={{ "--dir": dir, height: SKY.h } as React.CSSProperties}>
      <Tower w={30} h={58} cls="t1" seed={1} />
      <div className="tower-tall">
        <i className="mast" />
        <Tower w={38} h={52} cls="top" seed={2} />
        <Tower w={38} h={48} cls="stump" seed={4} />
      </div>
      <Tower w={34} h={76} cls="t3" seed={3} />
      <Tower w={26} h={46} cls="t4" seed={5} />
      <i className="plinth" />
    </div>
  );
}

const clamp = (x: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, x));
/** Cubic Bézier and its slope, one axis. */
const bez = (a: number, b: number, c: number, d: number, t: number) => (1 - t) ** 3 * a + 3 * (1 - t) ** 2 * t * b + 3 * (1 - t) * t * t * c + t ** 3 * d;
const slope = (a: number, b: number, c: number, d: number, t: number) => 3 * ((1 - t) ** 2 * (b - a) + 2 * (1 - t) * t * (c - b) + t * t * (d - c));

export function PlaneStrike({ from, to, atMe, onDone }: { from: THREE.Vector3; to: THREE.Vector3; atMe: boolean; onDone: () => void }) {
  const camera = useThree((s) => s.camera);
  const size = useThree((s) => s.size);
  const plane = useRef<HTMLDivElement>(null);
  const city = useRef<HTMLDivElement>(null);
  /** When it took off (performance.now()): the flight runs on the clock, so it stays with its sound. */
  const tookOff = useRef(0);
  const roll = useRef(0);
  const lastPuff = useRef(0);
  const [hit, setHit] = useState(false);
  /** Far seats: no room for the callout above the blast, so it goes under it. */
  const [below, setBelow] = useState(false);
  const timers = useRef<number[]>([]);
  // It comes in from the thrower's side; from straight across, from the side with more room.
  const [dir] = useState(() => {
    const [ax] = toScreen(from, camera, size);
    const [bx] = toScreen(to, camera, size);
    return Math.abs(bx - ax) > 140 ? Math.sign(bx - ax) : bx > size.width / 2 ? 1 : -1;
  });
  useEffect(() => {
    launchSound("plane", FLIGHT);
    return () => timers.current.forEach(clearTimeout);
  }, []);

  useFrame((_, dt) => {
    // The towers stand on the target's badge, but never up under the top bar.
    const [bx, by] = toScreen(to, camera, size);
    const base = Math.max(by + 14, SAFE.top + SKY.h + 12);
    if (city.current) city.current.style.transform = `translate(${bx}px, ${base}px)`;
    if (hit) return;
    const now = performance.now();
    tookOff.current ||= now;
    const t = Math.min(1, (now - tookOff.current) / 1000 / FLIGHT);
    // Level cruise, then faster and faster.
    const k = 0.62 * t + 0.38 * t ** 3;
    const [ax, ay] = toScreen(from, camera, size);
    const hx = bx - dir * 16;
    const hy = base - SKY.hit;
    // Room to line up: straight on when the target is off to the side, a wide swing out when it is close.
    const away = (hx - ax) * dir;
    const c1 = [clamp(ax + dir * (away > 300 ? 110 : -260), 60, size.width - 60), clamp(ay - 210, 100, size.height)];
    const c2 = [clamp(hx - dir * Math.max(330, away * 0.55), 20, size.width - 20), clamp(hy - 150, 90, size.height)];
    const x = bez(ax, c1[0], c2[0], hx, k);
    const y = bez(ay, c1[1], c2[1], hy, k);
    const angle = Math.atan2(slope(ay, c1[1], c2[1], hy, k), slope(ax, c1[0], c2[0], hx, k));
    // Flying left: roll over (a quick bank) so the wheels stay down, instead of flying upside down.
    const upright = Math.cos(angle) < 0 ? -1 : 1;
    if (!roll.current) roll.current = upright;
    roll.current += (upright - roll.current) * Math.min(1, dt * 9);
    if (plane.current) {
      plane.current.style.transform = `translate(${x}px, ${y}px) rotate(${angle}rad) scale(${0.62 + 0.5 * k}) scaleY(${roll.current})`;
      plane.current.style.opacity = "1";
    }
    if (now - lastPuff.current > 38) {
      lastPuff.current = now;
      const tail = 44 * (0.62 + 0.5 * k);
      puff(x - Math.cos(angle) * tail, y - Math.sin(angle) * tail, t > 0.55);
    }
    if (t >= 1) {
      setHit(true);
      setBelow(base - 170 < SAFE.top);
      landSound("plane");
      blast(hx, hy, 1.35);
      shakeScreen(atMe);
      const later = (ms: number, fn: () => void) => timers.current.push(window.setTimeout(fn, ms));
      later(380, () => blast(bx + dir * 34, base - 34, 0.6));
      later(760, () => {
        blast(bx - dir * 12, base - 22, 0.95);
        shakeScreen(false);
      });
      later(AFTER_MS, onDone);
    }
  });

  return (
    <Label calculatePosition={() => [0, 0]} zIndexRange={[45, 40]}>
      <div className="strike">
        <div className="strike-at" ref={city}>
          <Skyline hit={hit} dir={dir} />
          {hit && <div className={`impact-callout kaboom${below ? " under" : ""}`}>KABOOM!</div>}
        </div>
        {!hit && (
          <div className="strike-at plane" ref={plane} style={{ opacity: 0 }}>
            <PlaneArt />
          </div>
        )}
      </div>
    </Label>
  );
}
