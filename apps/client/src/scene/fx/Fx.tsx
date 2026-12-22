// Chat bubbles and emotes over seats, and throwables that arc from one seat to another.
import { useEffect, useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import { Label } from "../Label";
import * as THREE from "three";
import { play } from "../../audio/sfx";
import { onFx, type FxEvent } from "../../state/store";
import { EMOTE_ICON, THROW_ICON } from "../../shared/emotes";
import { CAMERA_HOME, type SeatSpot } from "../../layout/layout";

interface Live extends FxEvent {
  until: number;
}

function Projectile({ from, to, icon, onDone }: { from: THREE.Vector3; to: THREE.Vector3; icon: string; onDone: () => void }) {
  const group = useRef<THREE.Group>(null!);
  const t = useRef(0);
  const [landed, setLanded] = useState(false);
  useFrame((_, dt) => {
    if (landed) return;
    t.current = Math.min(1, t.current + dt / 0.9);
    const k = t.current;
    group.current.position.lerpVectors(from, to, k);
    group.current.position.y += Math.sin(Math.PI * k) * 0.7;
    if (k >= 1) {
      setLanded(true);
      play("pop");
      setTimeout(onDone, 900);
    }
  });
  return (
    <group ref={group} position={from}>
      <Label center zIndexRange={[40, 30]}>
        <div className={`projectile${landed ? " landed" : ""}`}>{icon}</div>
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
          const to = f.target !== undefined ? anchor(f.target).setY(0.45) : null;
          if (!to) return null;
          const from = f.fromSeat !== null ? anchor(f.fromSeat) : new THREE.Vector3(0, 1.2, 2);
          return (
            <Projectile
              key={f.id}
              from={from}
              to={to}
              icon={THROW_ICON[f.value as keyof typeof THROW_ICON] ?? "🍅"}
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
