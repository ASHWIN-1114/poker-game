// Everything that belongs to a seat: the character (or an empty chair), the floating badge,
// the bet label, plus the shared turn marker, dealer button and pot label.
import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Label } from "./Label";
import * as THREE from "three";
import { avatarKey, type MemberView } from "@poker/protocol";
import { serverNow, useApp } from "../state/store";
import { useStage, type Mood } from "../state/stage";
import { useUi } from "../state/ui";
import { CountUp } from "../shared/CountUp";
import { Character } from "./Character";
import { heroLayout } from "./framing";
import { POT_SPOT, potPileGap, potPileSpot, type SeatSpot } from "./layout";
import { splitPot } from "../shared/chips";
import { fmt } from "../shared/format";

interface MoodState {
  mood: Mood;
  at: number;
  folded: boolean;
  thinking: boolean;
  away: boolean;
  look: THREE.Vector3 | null;
}

function SeatOccupant({ spot, member, spots }: { spot: SeatSpot; member: MemberView; spots: SeatSpot[] }) {
  const moodRef = useRef<MoodState>({ mood: "idle", at: 0, folded: false, thinking: false, away: false, look: null });
  useEffect(() => {
    const fromStage = () => {
      const s = useStage.getState().seats[spot.seat];
      moodRef.current.mood = s.mood;
      moodRef.current.at = s.moodAt;
      moodRef.current.folded = s.inHand && s.folded;
    };
    const fromView = () => {
      const v = useApp.getState().view;
      const m = v?.members.find((x) => x.id === member.id);
      const turn = v?.turn?.seat ?? null;
      moodRef.current.thinking = turn === spot.seat;
      moodRef.current.away = !!m && (!m.connected || m.sittingOut);
      moodRef.current.look = turn !== null && turn !== spot.seat && spots[turn] ? spots[turn].character : null;
    };
    fromStage();
    fromView();
    const a = useStage.subscribe(fromStage);
    const b = useApp.subscribe(fromView);
    return () => {
      a();
      b();
    };
  }, [spot, member.id, spots]);
  return (
    <group position={spot.character} rotation={[0, spot.yaw + Math.PI, 0]} scale={0.9}>
      <Character avatar={member.avatar} moodRef={moodRef} seed={spot.seat} />
    </group>
  );
}

function EmptyChair({ spot }: { spot: SeatSpot }) {
  return (
    <group position={spot.character} rotation={[0, spot.yaw + Math.PI, 0]}>
      <mesh position={[0, 0.2, -0.2]} castShadow scale={[0.38, 0.26, 0.07]}>
        <capsuleGeometry args={[0.5, 1, 6, 12]} />
        <meshStandardMaterial color="#5C2522" roughness={0.6} />
      </mesh>
    </group>
  );
}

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
        ring.current.style.stroke = left < 5000 ? "#E5584F" : turn.usingTimeBank ? "#7FD3A8" : "#F2B54B";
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
      <div className={`badge${toAct ? " acting" : ""}${st.folded && st.inHand ? " folded" : ""}${won ? " won" : ""}${mine ? " mine" : ""}`} key={won}>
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
  const pos = useMemo(() => spot.bet.clone().addScaledVector(spot.normal, -0.09).setY(0.02), [spot]);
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
      <Label position={[POT_SPOT.x, 0.02, POT_SPOT.z - (piles.length > 1 ? 0.17 : 0.12)]} center zIndexRange={[5, 0]}>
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
      <meshBasicMaterial color={[2.2, 1.5, 0.6]} transparent opacity={0.6} toneMapped={false} depthWrite={false} />
    </mesh>
  );
}

function DealerButton({ spots }: { spots: SeatSpot[] }) {
  const group = useRef<THREE.Group>(null!);
  const button = useStage((s) => s.button);
  const tex = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = c.height = 128;
    const g = c.getContext("2d")!;
    g.fillStyle = "#F4EAD5";
    g.fillRect(0, 0, 128, 128);
    g.strokeStyle = "#C8A15A";
    g.lineWidth = 8;
    g.beginPath();
    g.arc(64, 64, 52, 0, Math.PI * 2);
    g.stroke();
    g.fillStyle = "#1E1A1C";
    g.font = '700 70px "Fraunces Variable", Georgia, serif';
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText("D", 64, 70);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }, []);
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
      <mesh castShadow position={[0, 0.008, 0]}>
        <cylinderGeometry args={[0.045, 0.045, 0.016, 32]} />
        <meshStandardMaterial attach="material-0" color="#E8DCC2" roughness={0.4} />
        <meshStandardMaterial attach="material-1" map={tex} roughness={0.4} />
        <meshStandardMaterial attach="material-2" color="#E8DCC2" roughness={0.4} />
      </mesh>
    </group>
  );
}

export function Seats({ spots, mySeat }: { spots: SeatSpot[]; mySeat: number | null }) {
  const seatsKey = useApp((s) =>
    (s.view?.seats ?? [])
      .map((id) => {
        const m = id ? s.view!.members.find((x) => x.id === id) : null;
        return m ? `${m.id}:${avatarKey(m.avatar)}` : "-";
      })
      .join(","),
  );
  const members = useMemo(() => {
    const v = useApp.getState().view;
    return spots.map((sp) => {
      const id = v?.seats[sp.seat];
      return id ? v!.members.find((m) => m.id === id) ?? null : null;
    });
  }, [seatsKey, spots]);

  return (
    <group>
      {spots.map((spot) => {
        const m = members[spot.seat];
        return (
          <group key={spot.seat}>
            {/* The seat at the bottom (t = 0) is where the camera sits: no body there, just the badge. */}
            {spot.t !== 0 && (m ? <SeatOccupant key={m.id + avatarKey(m.avatar)} spot={spot} member={m} spots={spots} /> : <EmptyChair spot={spot} />)}
            <Badge spot={spot} mine={spot.seat === mySeat} />
            <BetLabel spot={spot} />
          </group>
        );
      })}
      <PotLabel />
      <TurnMarker spots={spots} />
      <DealerButton spots={spots} />
    </group>
  );
}
