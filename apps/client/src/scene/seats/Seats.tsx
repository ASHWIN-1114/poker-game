// Everything that belongs to a seat: the floating nameplate badge (timer ring, stack, status) and
// the bet label, plus the shared turn marker, dealer button and pot label. No 3D bodies (decision 52).
import { useEffect, useMemo, useRef, type CSSProperties } from "react";
import { useFrame } from "@react-three/fiber";
import { Label } from "../Label";
import * as THREE from "three";
import { serverNow, useApp } from "../../state/store";
import { useStage } from "../../state/stage";
import { useUi } from "../../state/ui";
import { CountUp } from "../../shared/CountUp";
import { heroLayout } from "../../layout/framing";
import { betLabelSpot, POT_SPOT, potLabelSpot, potPileGap, potPileSpot, type SeatSpot } from "../../layout/layout";
import { splitPot } from "../../shared/chips";
import { fmt } from "../../shared/format";
import { FONT, GLOW, PALETTE } from "../theme";
import { PUCK, puckGeometry } from "../table/chipFeel";

function TimerRing({ seat }: { seat: number }) {
  const ring = useRef<SVGCircleElement>(null);
  const turn = useApp((s) => (s.view?.turn?.seat === seat ? s.view.turn : null));
  const paused = useApp((s) => s.view?.status === "paused");
  useEffect(() => {
    if (!turn) return;
    let raf = 0;
    const C = 2 * Math.PI * 21;
    const tick = () => {
      const left = Math.max(0, turn.endsAt - serverNow());
      const k = Math.min(1, left / (turn.total || 1));
      if (ring.current) {
        ring.current.style.strokeDashoffset = String(C * (1 - k));
        ring.current.style.stroke = left < 5000 ? PALETTE.coral : turn.usingTimeBank ? PALETTE.mint : PALETTE.gold;
      }
      if (!paused) raf = requestAnimationFrame(tick);
    };
    tick();
    return () => cancelAnimationFrame(raf);
  }, [turn, paused]);
  if (!turn) return null;
  return (
    <svg className="timer" viewBox="0 0 48 48">
      <circle cx="24" cy="24" r="21" className="timer-bg" />
      <circle ref={ring} cx="24" cy="24" r="21" className="timer-fg" strokeDasharray={2 * Math.PI * 21} />
    </svg>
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
  const won = useStage((s) => (s.award?.seats.includes(seat) ? s.award.id : 0));
  const near = mine || spot.t === 0;
  const pos = useMemo(() => {
    if (!near) return spot.badge;
    return spot.cards.clone().addScaledVector(spot.normal, 0.16).setY(0.1);
  }, [spot, near]);
  // Your own badge is a nameplate pinned across the bottom of your hero cards (screen pixels).
  const pinned = useMemo(
    () => (mine ? (_el: object, _cam: object, size: { width: number; height: number }) => [size.width / 2, heroLayout(size.width, size.height).plateY] : undefined),
    [mine],
  );

  if (!member) {
    if (youSeated) return null;
    return (
      <Label position={pos} center zIndexRange={[10, 0]}>
        <button className="sit-btn" onClick={() => useUi.getState().set({ buyInSeat: seat })}>
          Sit here
        </button>
      </Label>
    );
  }
  const status = !member.connected ? "Away" : member.busted ? "Busted" : member.sittingOut ? "Sitting out" : null;
  const action = st.action && performance.now() - st.action.at < 60_000 ? st.action : null;
  return (
    <Label position={pos} center zIndexRange={[20, 10]} calculatePosition={pinned}>
      <div className={`badge${toAct ? " acting" : ""}${st.folded && st.inHand ? " folded" : ""}${won ? " won" : ""}${mine ? " mine" : ""}`} key={won} style={{ "--accent": member.avatar.accentColor } as CSSProperties}>
        <TimerRing seat={seat} />
        <div className="badge-name">
          {member.isHost && <span className="crown" title="Host">♛</span>}
          <span className="badge-name-text" title={member.name}>{member.name}</span>
          {member.isBot && <span className="bot">bot</span>}
        </div>
        <div className="badge-stack">
          <CountUp value={st.stack} />
        </div>
        {/* One line under the stack, so the badge stays a fixed, small size (BADGE_HALF in framing.ts). */}
        {status ? (
          <div className="badge-status">{status}</div>
        ) : st.handName && st.inHand && !st.folded ? (
          <div className="badge-hand">{st.handName}</div>
        ) : (
          action && <div className={`badge-action k-${action.kind}`}>{action.label}</div>
        )}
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

function TurnMarker({ spots }: { spots: SeatSpot[] }) {
  const mesh = useRef<THREE.Mesh>(null!);
  const turnSeat = useApp((s) => s.view?.turn?.seat ?? null);
  useFrame(({ clock }, dt) => {
    const m = mesh.current;
    const spot = turnSeat !== null ? spots[turnSeat] : null;
    m.visible = !!spot;
    if (!spot) return;
    m.position.lerp(spot.marker, Math.min(1, dt * 10));
    const s = 1 + Math.sin(clock.elapsedTime * 5) * 0.06;
    m.scale.set(s, s, 1);
    (m.material as THREE.MeshBasicMaterial).opacity = 0.55 + Math.sin(clock.elapsedTime * 5) * 0.2;
  });
  return (
    <mesh ref={mesh} rotation={[-Math.PI / 2, 0, 0]} visible={false}>
      <ringGeometry args={[0.15, 0.172, 48]} />
      <meshBasicMaterial color={GLOW.turnRing} transparent opacity={0.6} toneMapped={false} depthWrite={false} />
    </mesh>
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
          <BetLabel spot={spot} />
        </group>
      ))}
      <PotLabel />
      <TurnMarker spots={spots} />
      <DealerButton spots={spots} />
    </group>
  );
}
