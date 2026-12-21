// Board, frame, the world under/behind it, cards, chips and dealer button, per look direction.
import { useMemo } from "react";
import * as THREE from "three";
import { stadiumShape } from "../scene/Table";
import { TABLE } from "../scene/layout";
import type { Look } from "./directions";
import { boardTexture, cardTexture, chipEdgeTexture, chipTexture, roundRect, woodTexture } from "./textures";

export const LT = { half: TABLE.half + 0.1, radius: TABLE.radius + 0.06, frame: 0.16 };
export const LCARD = { w: 0.24, h: 0.336 };
export const LCHIP = { r: 0.045, h: 0.014 };

function ringGeo(outer: number, inner: number, depth: number, bevel: number) {
  const s = stadiumShape(outer, LT.half);
  s.holes.push(new THREE.Path(stadiumShape(inner, LT.half).getPoints(96).reverse()));
  const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 5, curveSegments: 64 });
  g.rotateX(-Math.PI / 2);
  return g;
}

export function Board({ look }: { look: Look }) {
  const felt = useMemo(() => {
    const g = new THREE.ShapeGeometry(stadiumShape(LT.radius, LT.half), 96);
    g.rotateX(-Math.PI / 2);
    return g;
  }, []);
  const feltMat = useMemo(() => {
    const t = boardTexture(look, LT.half, LT.radius).clone();
    t.repeat.set(1 / (2 * (LT.half + LT.radius)), 1 / (2 * LT.radius));
    t.offset.set(0.5, 0.5);
    t.needsUpdate = true;
    return new THREE.MeshStandardMaterial({ map: t, roughness: look.id === "B" ? 0.75 : 0.9 });
  }, [look]);
  const frame = useMemo(() => ringGeo(LT.radius + LT.frame, LT.radius - 0.005, 0.05, 0.025), []);
  const frameMat = useMemo(() => {
    const m = new THREE.MeshPhysicalMaterial({ color: look.frame, roughness: look.frameRough, clearcoat: look.frameClear, clearcoatRoughness: 0.25 });
    if (look.id === "A") {
      m.map = woodTexture("#B07A52", "frameA", 26);
      m.color.set("#C98E5E");
    }
    return m;
  }, [look]);
  const baseMat = useMemo(() => new THREE.MeshStandardMaterial({ color: look.id === "A" ? "#4A3020" : look.id === "B" ? "#3B2F8F" : "#8A6A4A", roughness: 0.7 }), [look]);
  const base = useMemo(() => {
    const g = new THREE.ExtrudeGeometry(stadiumShape(LT.radius + LT.frame - 0.03, LT.half), { depth: 0.06, bevelEnabled: false, curveSegments: 48 });
    g.rotateX(-Math.PI / 2);
    return g;
  }, []);
  return (
    <group>
      <mesh geometry={felt} material={feltMat} position={[0, 0.001, 0]} receiveShadow />
      <mesh geometry={frame} material={frameMat} position={[0, -0.02, 0]} castShadow receiveShadow />
      <mesh geometry={base} material={baseMat} position={[0, -0.065, 0]} receiveShadow />
    </group>
  );
}

/** What the board sits on and what's behind it. */
export function World({ look }: { look: Look }) {
  if (look.id === "A") return <DiningRoom look={look} />;
  if (look.id === "B") return <GameBox look={look} />;
  return <PaperDiorama look={look} />;
}

function DiningRoom({ look }: { look: Look }) {
  const top = useMemo(() => {
    const t = woodTexture("#7A4E32", "tableA", 60).clone();
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(3, 2);
    t.needsUpdate = true;
    return new THREE.MeshStandardMaterial({ map: t, roughness: 0.55 });
  }, []);
  const ceramic = useMemo(() => new THREE.MeshPhysicalMaterial({ color: look.paper, roughness: 0.25, clearcoat: 0.8 }), [look]);
  const dieMat = useMemo(() => new THREE.MeshPhysicalMaterial({ color: "#F4EBDD", roughness: 0.3, clearcoat: 0.6 }), []);
  const boxMat = useMemo(() => new THREE.MeshStandardMaterial({ color: look.red, roughness: 0.7 }), [look]);
  return (
    <group>
      <mesh position={[0, -0.1, 0]} material={top} receiveShadow>
        <boxGeometry args={[7, 0.08, 4.6]} />
      </mesh>
      {/* A mug, dice and the game box lid: game night */}
      <group position={[2.45, -0.06, 0.55]}>
        <mesh position={[0, 0.11, 0]} material={ceramic} castShadow>
          <cylinderGeometry args={[0.1, 0.09, 0.22, 32]} />
        </mesh>
        <mesh position={[0.12, 0.12, 0]} rotation={[Math.PI / 2, 0, 0]} material={ceramic}>
          <torusGeometry args={[0.05, 0.014, 10, 20]} />
        </mesh>
      </group>
      <mesh position={[-2.3, -0.005, 0.85]} rotation={[0, 0.5, 0]} material={dieMat} castShadow>
        <boxGeometry args={[0.12, 0.12, 0.12]} />
      </mesh>
      <mesh position={[-2.05, -0.005, 1.05]} rotation={[0, -0.3, 0]} material={dieMat} castShadow>
        <boxGeometry args={[0.12, 0.12, 0.12]} />
      </mesh>
      <mesh position={[-2.7, -0.03, -0.9]} rotation={[0, 0.25, 0]} material={boxMat} castShadow receiveShadow>
        <boxGeometry args={[1.1, 0.07, 1.1]} />
      </mesh>
      {/* Pendant lamp */}
      <group position={[0, 2.35, -0.1]}>
        <mesh position={[0, 0.8, 0]}>
          <cylinderGeometry args={[0.006, 0.006, 1.6, 6]} />
          <meshStandardMaterial color="#2B2A33" />
        </mesh>
        <mesh>
          <coneGeometry args={[0.32, 0.26, 40, 1, true]} />
          <meshStandardMaterial color="#2E8C86" side={THREE.DoubleSide} roughness={0.5} />
        </mesh>
        <mesh position={[0, -0.08, 0]}>
          <sphereGeometry args={[0.07, 16, 12]} />
          <meshBasicMaterial color="#FFE9C4" />
        </mesh>
      </group>
    </group>
  );
}

function GameBox({ look }: { look: Look }) {
  const wall = useMemo(() => new THREE.MeshStandardMaterial({ color: look.ground, roughness: 0.6 }), [look]);
  const floor = useMemo(() => new THREE.MeshStandardMaterial({ color: "#F6D774", roughness: 0.8 }), []);
  const die = useMemo(() => new THREE.MeshPhysicalMaterial({ color: "#FF7AA8", roughness: 0.25, clearcoat: 1 }), []);
  const die2 = useMemo(() => new THREE.MeshPhysicalMaterial({ color: "#4FB3FF", roughness: 0.25, clearcoat: 1 }), []);
  const W = 5.6;
  const D = 3.8;
  const H = 0.4;
  return (
    <group position={[0, -0.1, 0]}>
      <mesh position={[0, -0.02, 0]} material={floor} receiveShadow>
        <boxGeometry args={[W, 0.04, D]} />
      </mesh>
      {[
        [0, H / 2, -D / 2, W, H, 0.08],
        [0, H / 2, D / 2, W, H * 0.5, 0.08],
        [-W / 2, H / 2, 0, 0.08, H, D],
        [W / 2, H / 2, 0, 0.08, H, D],
      ].map(([x, y, z, w, h, d], i) => (
        <mesh key={i} position={[x, i === 1 ? h / 2 : y, z]} material={wall} castShadow receiveShadow>
          <boxGeometry args={[w, h, d]} />
        </mesh>
      ))}
      <mesh position={[2.25, 0.12, 1.0]} rotation={[0.4, 0.6, 0.2]} material={die} castShadow>
        <boxGeometry args={[0.2, 0.2, 0.2]} />
      </mesh>
      <mesh position={[-2.3, 0.1, 1.2]} rotation={[0.1, -0.5, 0.3]} material={die2} castShadow>
        <boxGeometry args={[0.18, 0.18, 0.18]} />
      </mesh>
    </group>
  );
}

function PaperDiorama({ look }: { look: Look }) {
  const ground = useMemo(() => new THREE.MeshStandardMaterial({ color: look.ground, roughness: 1 }), [look]);
  const layers = useMemo(() => {
    const cols = ["#8A7BA8", "#6E5F8E", "#54477A"];
    return cols.map((c, li) => {
      const s = new THREE.Shape();
      const w = 12;
      s.moveTo(-w / 2, 0);
      let x = -w / 2;
      let k = li * 7 + 3;
      while (x < w / 2) {
        const bw = 0.35 + ((k * 37) % 10) / 14;
        const bh = 0.9 + ((k * 53) % 10) / (5 - li) + li * 0.5;
        s.lineTo(x, bh);
        if (k % 3 === 0) s.lineTo(x + bw / 2, bh + 0.25);
        s.lineTo(x + bw, bh);
        x += bw;
        k++;
      }
      s.lineTo(w / 2, 0);
      s.closePath();
      const g = new THREE.ExtrudeGeometry(s, { depth: 0.02, bevelEnabled: false });
      return { g, m: new THREE.MeshStandardMaterial({ color: c, roughness: 1 }), z: -2.2 - li * 0.55, y: -0.1 };
    });
  }, []);
  const moon = useMemo(() => new THREE.MeshBasicMaterial({ color: "#F2E9D8" }), []);
  return (
    <group>
      <mesh position={[0, -0.12, 0]} material={ground} receiveShadow>
        <boxGeometry args={[12, 0.06, 6]} />
      </mesh>
      {layers.map((l, i) => (
        <mesh key={i} geometry={l.g} material={l.m} position={[0, l.y, l.z]} castShadow receiveShadow />
      ))}
      <mesh position={[2.4, 2.9, -4]} material={moon}>
        <circleGeometry args={[0.5, 48]} />
      </mesh>
    </group>
  );
}

// ---------------------------------------------------------------------------- cards and chips

export function cardGeometry() {
  const s = new THREE.Shape();
  const { w, h } = LCARD;
  const r = 0.022;
  s.moveTo(r, 0);
  s.lineTo(w - r, 0);
  s.quadraticCurveTo(w, 0, w, r);
  s.lineTo(w, h - r);
  s.quadraticCurveTo(w, h, w - r, h);
  s.lineTo(r, h);
  s.quadraticCurveTo(0, h, 0, h - r);
  s.lineTo(0, r);
  s.quadraticCurveTo(0, 0, r, 0);
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.005, bevelEnabled: false, curveSegments: 6 });
  // UVs: shape x,y → 0..1
  const uv = g.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / w, uv.getY(i) / h);
  g.translate(-w / 2, -h / 2, 0);
  return g;
}

const CARD_GEO = cardGeometry();

export function Card({ look, card, position, rotation, scale = 1 }: { look: Look; card: string; position: [number, number, number]; rotation?: [number, number, number]; scale?: number }) {
  const mats = useMemo(() => [new THREE.MeshStandardMaterial({ map: cardTexture(look, card), roughness: 0.45 }), new THREE.MeshStandardMaterial({ color: look.id === "B" ? look.ink : "#E6DBC6", roughness: 0.6 })], [look, card]);
  return <mesh geometry={CARD_GEO} material={mats} position={position} rotation={rotation ?? [-Math.PI / 2, 0, 0]} scale={scale} castShadow receiveShadow />;
}

const CHIP_GEO = new THREE.CylinderGeometry(LCHIP.r, LCHIP.r, LCHIP.h, 40);
const VALUES = ["5", "25", "100", "500"];

export function ChipStack({ look, at, counts }: { look: Look; at: [number, number, number]; counts: number[] }) {
  // counts[i] chips of value i, as side-by-side stacks.
  const mats = useMemo(
    () =>
      look.chips.map((c, i) => {
        const side = new THREE.MeshPhysicalMaterial({ map: chipEdgeTexture(look, c), roughness: look.chipRough, clearcoat: look.chipClear });
        const face = new THREE.MeshPhysicalMaterial({ map: chipTexture(look, c, VALUES[i]), roughness: look.chipRough, clearcoat: look.chipClear });
        return [side, face, face];
      }),
    [look],
  );
  const stacks = counts.map((n, i) => ({ n, i })).filter((s) => s.n > 0);
  return (
    <group position={at}>
      {stacks.map((s, k) => (
        <group key={s.i} position={[(k - (stacks.length - 1) / 2) * LCHIP.r * 2.15, 0, (k % 2) * 0.01]}>
          {Array.from({ length: s.n }, (_, j) => (
            <mesh key={j} geometry={CHIP_GEO} material={mats[s.i]} position={[Math.sin(j * 2.1) * 0.002, LCHIP.h / 2 + j * LCHIP.h, Math.cos(j * 1.7) * 0.002]} rotation={[0, j * 0.7, 0]} castShadow receiveShadow />
          ))}
        </group>
      ))}
    </group>
  );
}

export function DealerButton({ look, at }: { look: Look; at: [number, number, number] }) {
  const tex = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = c.height = 256;
    const g = c.getContext("2d")!;
    g.fillStyle = look.paper;
    g.fillRect(0, 0, 256, 256);
    g.fillStyle = look.ink;
    g.font = `800 150px ${look.id === "B" ? "Fredoka Variable" : look.id === "C" ? "Bricolage Grotesque Variable" : "Fraunces Variable"}`;
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText("D", 128, 140);
    roundRect(g, 0, 0, 0, 0, 0);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }, [look]);
  const mats = useMemo(() => {
    const face = new THREE.MeshPhysicalMaterial({ map: tex, roughness: 0.35, clearcoat: 0.6 });
    return [new THREE.MeshPhysicalMaterial({ color: look.ink, roughness: 0.4 }), face, face];
  }, [tex, look]);
  return (
    <mesh position={[at[0], 0.014, at[2]]} material={mats} castShadow>
      <cylinderGeometry args={[0.07, 0.07, 0.028, 40]} />
    </mesh>
  );
}
