// Cards, chips and the winner ring. The director animates them through the Rig refs.
import { useMemo } from "react";
import * as THREE from "three";
import { Mat, useLook } from "./Mat";
import { CARD_H, CARD_W, CHIPS_PER_SEAT, SEATS, type Layout } from "./layout";
import { cardBack, cardFace } from "./textures";

export interface Rig {
  cards: THREE.Group[];
  chips: THREE.Group[][];
  avatars: (THREE.Group | null)[];
  ring: THREE.Group | null;
}

export const newRig = (): Rig => ({
  cards: [],
  chips: Array.from({ length: SEATS }, () => []),
  avatars: [],
  ring: null,
});

// Hole cards: index = round * 8 + seat. Board: 16..20.
// Seat 5 makes kings full; you (seat 0) make nines full and lose: a proper bad beat.
export const CARD_CODES = [
  "9d", "4c", "7s", "Jd", "3h", "Kd", "8c", "5s",
  "As", "6d", "Qh", "2c", "Ts", "Qc", "4h", "Jc",
  "Ks", "9h", "9c", "2d", "Kh",
];

function cardGeometry(th: number) {
  const w = CARD_W;
  const h = CARD_H;
  const r = 0.045;
  const s = new THREE.Shape();
  s.moveTo(-w / 2 + r, -h / 2);
  s.lineTo(w / 2 - r, -h / 2);
  s.quadraticCurveTo(w / 2, -h / 2, w / 2, -h / 2 + r);
  s.lineTo(w / 2, h / 2 - r);
  s.quadraticCurveTo(w / 2, h / 2, w / 2 - r, h / 2);
  s.lineTo(-w / 2 + r, h / 2);
  s.quadraticCurveTo(-w / 2, h / 2, -w / 2, h / 2 - r);
  s.lineTo(-w / 2, -h / 2 + r);
  s.quadraticCurveTo(-w / 2, -h / 2, -w / 2 + r, -h / 2);

  const face = new THREE.ShapeGeometry(s, 6);
  const pos = face.attributes.position;
  const uv = face.attributes.uv;
  for (let i = 0; i < pos.count; i++) uv.setXY(i, (pos.getX(i) + w / 2) / w, (pos.getY(i) + h / 2) / h);

  const body = new THREE.ExtrudeGeometry(s, { depth: th, bevelEnabled: false, curveSegments: 6 });
  body.rotateX(-Math.PI / 2);
  body.translate(0, -th / 2, 0);
  const front = face.clone();
  front.rotateX(-Math.PI / 2);
  front.translate(0, th / 2 + 0.0008, 0);
  const back = face.clone();
  back.rotateX(Math.PI / 2);
  back.translate(0, -th / 2 - 0.0008, 0);
  return { body, front, back };
}

export function Pieces({ layout, rig }: { layout: Layout; rig: Rig }) {
  const { theme: t } = useLook();
  const geo = useMemo(() => cardGeometry(t.cardThickness), [t]);
  const back = cardBack(t);
  const tavern = t.id === "tavern";

  return (
    <>
      {CARD_CODES.map((code, i) => (
        <group key={code} ref={(g) => { if (g) rig.cards[i] = g; }}>
          <mesh geometry={geo.body} castShadow>
            <Mat color={t.cardEdge} rough={0.6} outlineWidth={0.01} />
          </mesh>
          <mesh geometry={geo.front}>
            <Mat map={cardFace(t, code)} rough={t.id === "space" ? 0.35 : 0.65} outline={false} />
          </mesh>
          <mesh geometry={geo.back}>
            <Mat map={back} rough={0.5} outline={false} />
          </mesh>
        </group>
      ))}

      {Array.from({ length: SEATS }, (_, s) =>
        Array.from({ length: CHIPS_PER_SEAT }, (_, i) => {
          const color = t.chips[(s + Math.floor(i / 2)) % t.chips.length];
          return (
            <group key={`${s}-${i}`} ref={(g) => { if (g) rig.chips[s][i] = g; }}>
              <mesh castShadow receiveShadow>
                <cylinderGeometry args={[0.13, 0.13, 0.036, 28]} />
                <Mat
                  color={color}
                  metal={tavern ? 0.85 : 0}
                  rough={tavern ? 0.35 : t.gloss.rough + 0.1}
                  clearcoat={t.gloss.clearcoat * 0.7}
                  outlineWidth={0.008}
                />
              </mesh>
              <mesh>
                <cylinderGeometry args={[0.082, 0.082, 0.039, 24]} />
                {t.id === "space" ? (
                  <Mat basic color={t.chipInlay} glow={1.2} />
                ) : (
                  <Mat color={tavern ? color : t.chipInlay} metal={tavern ? 0.6 : 0} rough={tavern ? 0.6 : 0.5} outline={false} />
                )}
              </mesh>
            </group>
          );
        }),
      )}

      <group ref={(g) => { rig.ring = g; }} position={[layout.hole[5][0].x, 0.012, layout.hole[5][0].z]}>
        <mesh rotation-x={-Math.PI / 2}>
          <ringGeometry args={[0.5, 0.6, 48]} />
          <Mat basic color={t.accent} glow={2.2} />
        </mesh>
      </group>
    </>
  );
}
