// Everything that belongs to a seat: the nameplate pod (monogram disc + timer ring, name, stack,
// status; turn glow, folded/won/away states) and the bet label, plus the dealer button and pot label.
// No 3D bodies (decision 52); the turn is shown by the pod itself, not a ring on the felt.
import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { useFrame } from "@react-three/fiber";
import { Label } from "../Label";
import * as THREE from "three";
import { serverNow, useApp } from "../../state/store";
import { useStage } from "../../state/stage";
import { useUi } from "../../state/ui";
import { CountUp } from "../../shared/CountUp";
import { beatPhase, beatScale, LOW_MS } from "../../shared/hudMotion";
import { heroLayout } from "../../layout/framing";
import { betLabelSpot, POT_SPOT, potLabelSpot, potPileGap, potPileSpot, type SeatSpot } from "../../layout/layout";
import { splitPot } from "../../shared/chips";
import { darkTextOn, fmt, handLabel, monogram, shortHand } from "../../shared/format";
import { liveHand } from "../../shared/handStrength";
import { FONT, PALETTE } from "../theme";
import { PUCK, puckGeometry } from "../table/chipFeel";

/** Radius of the timer ring in its 40 × 40 viewBox; the ring wraps the monogram disc. */
const RING_R = 18;
const RING_C = 2 * Math.PI * RING_R;

/**
 * Conic timer ring round the disc: gold, coral under 5 s, mint on the time bank. In the last 5 s it
 * beats like a heart (J.6, in step with the HUD's tick) and trembles; reduce motion keeps it still.
 */
function TimerRing({ seat }: { seat: number }) {
  const ring = useRef<SVGCircleElement>(null);
  const svg = useRef<SVGSVGElement>(null);
  const turn = useApp((s) => (s.view?.turn?.seat === seat ? s.view.turn : null));
  const paused = useApp((s) => s.view?.status === "paused");
  useEffect(() => {
    if (!turn) return;
    let raf = 0;
    const tick = () => {
      const left = Math.max(0, turn.endsAt - serverNow());
      const k = Math.min(1, left / (turn.total || 1));
      if (ring.current) {
        ring.current.style.strokeDashoffset = String(RING_C * (1 - k));
        ring.current.style.stroke = left < LOW_MS ? PALETTE.coral : turn.usingTimeBank ? PALETTE.mint : PALETTE.gold;
      }
      if (svg.current) {
        const low = left < LOW_MS && left > 0 && !useUi.getState().reduceMotion;
        const shake = low ? Math.sin(performance.now() * 0.06) * (3 - (2 * left) / LOW_MS) : 0;
        svg.current.style.transform = low ? `rotate(${-90 + shake}deg) scale(${beatScale(beatPhase(left))})` : "";
      }
      if (!paused) raf = requestAnimationFrame(tick);
    };
    tick();
    return () => cancelAnimationFrame(raf);
  }, [turn, paused]);
  if (!turn) return null;
  return (
    <svg ref={svg} className="timer" viewBox="0 0 40 40">
      <circle cx="20" cy="20" r={RING_R} className="timer-bg" />
      <circle ref={ring} cx="20" cy="20" r={RING_R} className="timer-fg" strokeDasharray={RING_C} />
    </svg>
  );
}

/** Accent disc with the player's initials: the portrait slot (video goes here later). */
function Disc({ seat, name, accent, bot }: { seat: number; name: string; accent: string; bot: boolean }) {
  return (
    <div className={`pod-disc${darkTextOn(accent) ? " dark" : ""}`}>
      <span className="pod-mono">{monogram(name)}</span>
      <TimerRing seat={seat} />
      {bot && <span className="bot" title="Bot">bot</span>}
    </div>
  );
}

function Badge({ spot, mine }: { spot: SeatSpot; mine: boolean }) {
  const seat = spot.seat;
  const member = useApp((s) => {
    const id = s.view?.seats[seat];
    return id ? s.view!.members.find((m) => m.id === id) ?? null : null;
  });
  const youSeated = useApp((s) => s.view?.members.find((m) => m.id === s.you)?.seat != null);
  const st = useStage((s) => s.seats[seat]);
  const toAct = useApp((s) => s.view?.turn?.seat === seat);
  // Your own best hand right now (host setting), from your cards and the board as the stage shows it.
  const strengthOn = useApp((s) => !!s.view?.settings.showHandStrength);
  const board = useStage((s) => s.board);
  const live = useMemo(() => (mine && strengthOn && st.inHand && !st.folded ? liveHand(st.hole, board) : null), [mine, strengthOn, st.inHand, st.folded, st.hole, board]);
  const won = useStage((s) => (s.award?.seats.includes(seat) ? s.award.id : 0));
  // While the hand is played your pod sits beside your hero cards (screen pixels, Y12); from above
  // (overview) it is back at your seat, like everyone's.
  const overview = useStage((s) => s.overview);
  const hero = mine && !overview;
  const pinned = useMemo(
    () =>
      hero
        ? (_el: object, _cam: object, size: { width: number; height: number }) => {
            const { plate } = heroLayout(size.width, size.height);
            return [plate.x, plate.y];
          }
        : undefined,
    [hero],
  );
  // From above, pods sit on the rail so the camera can come closer; they slide there with it.
  const pos = overview ? spot.badgeAbove : spot.badge;
  const slide = useRef<THREE.Group>(null);
  useFrame((_, dt) => void slide.current?.position.lerp(pos, 1 - Math.exp(-dt * 7)));
  const [start] = useState(() => pos.clone());
  // A throwable is picked: every other player's pod is a target, one click throws it.
  const target = useUi((s) => !!s.throwing) && !mine;
  const throwHere = () => {
    const { throwing, set } = useUi.getState();
    if (!throwing) return;
    useApp.getState().send({ t: "throw", item: throwing, target: seat });
    set({ throwing: null, threwAt: performance.now() });
  };

  if (!member) {
    if (youSeated) return null;
    return (
      <group ref={slide} position={start}>
        <Label center zIndexRange={[10, 0]}>
        <button className="sit-btn" onClick={() => useUi.getState().set({ buyInSeat: seat })}>
          <span className="sit-plus">+</span> Seat {seat + 1}
        </button>
        </Label>
      </group>
    );
  }
  const status = !member.connected ? "Away" : member.busted ? "Busted" : member.sittingOut ? "Sitting out" : null;
  const action = st.action && performance.now() - st.action.at < 60_000 ? st.action : null;
  const cls = ["badge", toAct && "acting", st.folded && st.inHand && "folded", won && "won", status && "away", mine && "mine", hero && "hero", target && "target"].filter(Boolean).join(" ");
  return (
    <group ref={slide} position={start}>
    <Label center zIndexRange={[20, 10]} calculatePosition={pinned}>
      <div className={cls} key={won} onClick={target ? throwHere : undefined} style={{ "--accent": member.avatar.accentColor } as CSSProperties}>
        <Disc seat={seat} name={member.name} accent={member.avatar.accentColor} bot={member.isBot} />
        {member.rebuys > 0 && (
          <span className="rebuy-tag" title={`Rebought ${member.rebuys} time${member.rebuys > 1 ? "s" : ""}`}>
            RE {member.rebuys}
          </span>
        )}
        <div className="pod-body">
          <div className="badge-name">
            {member.isHost && <span className="crown" title="Host">♛</span>}
            <span className="badge-name-text" title={member.name}>{member.name}</span>
          </div>
          <div className="badge-stack">
            <CountUp value={st.stack} />
          </div>
          {/* One line under the stack, so the pod stays a fixed, small size (BADGE_HALF in framing.ts). */}
          {status ? (
            <div className="badge-status">{status}</div>
          ) : hero ? (
            // Your hand's name lives on your cards (HeroHandLabel); here, only what you just did.
            action && <div className={`badge-action k-${action.kind}`}>{action.label}</div>
          ) : st.handName && st.inHand && (!st.folded || st.shown) ? (
            // Folded hands turned up after the hand show what they'd have had, too.
            <div className="badge-hand" title={st.handName}>{shortHand(st.handName)}</div>
          ) : live ? (
            <div className="badge-hand live" title={`You have: ${live}`}>{shortHand(live)}</div>
          ) : (
            action && <div className={`badge-action k-${action.kind}`}>{action.label}</div>
          )}
        </div>
      </div>
    </Label>
    </group>
  );
}

/**
 * Your best hand right now, in proper words ("Pair (8s)", "Flush (K high)", Y12), alone on a pill
 * across the bottom of your hero cards. From your cards and the board as the stage shows them (host
 * setting showHandStrength), or the name the server gave at showdown.
 */
function HeroHandLabel({ spot }: { spot: SeatSpot }) {
  const st = useStage((s) => s.seats[spot.seat]);
  const board = useStage((s) => s.board);
  const overview = useStage((s) => s.overview);
  const strengthOn = useApp((s) => !!s.view?.settings.showHandStrength);
  const name = useMemo(() => {
    if (!st.inHand || st.folded || st.dealt < 2) return null;
    return st.handName ?? (strengthOn ? liveHand(st.hole, board) : null);
  }, [st.inHand, st.folded, st.dealt, st.handName, st.hole, board, strengthOn]);
  const pinned = useMemo(
    () => (_el: object, _cam: object, size: { width: number; height: number }) => {
      const L = heroLayout(size.width, size.height);
      return [L.cx, L.labelY];
    },
    [],
  );
  if (!name || overview) return null;
  return (
    <Label position={spot.cards} center zIndexRange={[22, 20]} calculatePosition={pinned}>
      <div className="hero-hand" key={name} title={name}>
        {handLabel(name)}
      </div>
    </Label>
  );
}

function BetLabel({ spot }: { spot: SeatSpot }) {
  const bet = useStage((s) => s.seats[spot.seat].bet);
  const pos = useMemo(() => betLabelSpot(spot), [spot]);
  if (bet <= 0) return null;
  return (
    <Label position={pos} center zIndexRange={[5, 0]}>
      <div className="bet-pill">
        <CountUp value={bet} duration={300} />
      </div>
    </Label>
  );
}

function PotLabel() {
  const pot = useStage((s) => s.pot);
  const bets = useStage((s) => s.seats.reduce((a, x) => a + x.bet, 0));
  const kick = useStage((s) => s.potKick);
  const potsKey = useApp((s) => JSON.stringify(s.view?.hand?.pot.pots.map((p) => p.amount) ?? []));
  const pots = useMemo(() => (JSON.parse(potsKey) as number[]).map((amount) => ({ amount })), [potsKey]);
  const piles = splitPot(pot, pots);
  if (pot + bets <= 0) return null;
  return (
    <>
      <Label position={potLabelSpot(piles.length).toArray()} center zIndexRange={[5, 0]}>
        <div className="pot-label" key={kick}>
          <span className="pot-word">Pot</span> <CountUp value={pot + bets} />
        </div>
      </Label>
      {/* Side pots: each pile gets its own exact label under it. */}
      {piles.length > 1 &&
        piles.map((amount, i) =>
          amount > 0 ? (
            <Label
              key={i}
              // Just in front of its pile; when piles are close, every other pill drops a row.
              position={potPileSpot(i, piles.length)
                .setZ(POT_SPOT.z + 0.075 + (potPileGap(piles.length) < 0.3 && i % 2 ? 0.05 : 0))
                .toArray()}
              center
              zIndexRange={[5, 0]}
            >
              <div className="side-pot-pill">
                <span>{i === 0 ? "Main" : `Side ${i}`}</span> {fmt(amount)}
              </div>
            </Label>
          ) : null,
        )}
    </>
  );
}

function DealerButton({ spots }: { spots: SeatSpot[] }) {
  const group = useRef<THREE.Group>(null!);
  const button = useStage((s) => s.button);
  const geometry = useMemo(puckGeometry, []);
  const tex = useMemo(() => {
    // The top face: ivory with a brass inner ring and a bold "D". The face disc covers the middle
    // (r − bevel) / r of the canvas (planar UVs, chipFeel.ts).
    const c = document.createElement("canvas");
    c.width = c.height = 256;
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    const face = (128 * (PUCK.r - PUCK.bevel)) / PUCK.r;
    const paint = () => {
      const g = c.getContext("2d")!;
      g.fillStyle = PALETTE.ivory;
      g.fillRect(0, 0, 256, 256);
      g.strokeStyle = PALETTE.brassLo;
      g.lineWidth = 7;
      g.beginPath();
      g.arc(128, 128, face - 13, 0, Math.PI * 2);
      g.stroke();
      g.fillStyle = PALETTE.ink;
      g.font = `700 128px ${FONT.display}`;
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.fillText("D", 128, 138);
      t.needsUpdate = true;
    };
    paint();
    document.fonts?.load(`700 128px "${FONT.displayFamily}"`).then(paint, () => {});
    return t;
  }, []);
  useEffect(() => () => {
    geometry.dispose();
    tex.dispose();
  }, [geometry, tex]);
  const target = button !== null && spots[button] ? spots[button].button : null;
  const hop = useRef({ t: 1, from: new THREE.Vector3(), to: new THREE.Vector3() });
  useEffect(() => {
    if (!target) return;
    const h = hop.current;
    h.from.copy(group.current.position);
    h.to.copy(target);
    h.t = group.current.visible ? 0 : 1;
    if (!group.current.visible) group.current.position.copy(target);
  }, [target]);
  useFrame((_, dt) => {
    const g = group.current;
    g.visible = !!target;
    const h = hop.current;
    if (h.t >= 1) return;
    h.t = Math.min(1, h.t + dt / 0.6);
    const k = 1 - Math.pow(1 - h.t, 3);
    g.position.lerpVectors(h.from, h.to, k);
    g.position.y += Math.sin(Math.PI * h.t) * 0.12;
    g.rotation.y = h.t * Math.PI * 2;
  });
  return (
    <group ref={group} visible={false}>
      {/* Thick brass-rimmed puck: brass band + bevel, ivory top (material groups from puckGeometry). */}
      <mesh castShadow geometry={geometry}>
        <meshStandardMaterial attach="material-0" color={PALETTE.brass} metalness={1} roughness={0.3} />
        <meshStandardMaterial attach="material-1" map={tex} roughness={0.35} />
        <meshStandardMaterial attach="material-2" color={PALETTE.brassLo} metalness={1} roughness={0.4} />
      </mesh>
    </group>
  );
}

export function Seats({ spots, mySeat }: { spots: SeatSpot[]; mySeat: number | null }) {
  return (
    <group>
      {spots.map((spot) => (
        <group key={spot.seat}>
          <Badge spot={spot} mine={spot.seat === mySeat} />
          {spot.seat === mySeat && <HeroHandLabel spot={spot} />}
          <BetLabel spot={spot} />
        </group>
      ))}
      <PotLabel />
      <DealerButton spots={spots} />
    </group>
  );
}
