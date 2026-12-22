// The members' card room around the table: walnut wainscoting, wine damask wallpaper, a lit back
// bar, sconces, paintings, a grandfather clock, curtains, palms, armchairs, a second table and a
// patterned carpet. Static, soft-focus background: repeated pieces are instanced or share
// materials, and nothing here casts shadows except the near furniture.
import { useMemo } from "react";
import { useTexture } from "@react-three/drei";
import * as THREE from "three";
import { Prop } from "./Prop";
import { StaticMerge } from "./StaticMerge";
import { stadiumShape } from "../table/Table";

export const FLOOR_Y = -0.78;
const ROOM = { x: 5.2, back: -4.4, front: 4.2, height: 3.3 };

function canvasTex(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void, repeat?: [number, number]) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  draw(c.getContext("2d")!);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  if (repeat) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(...repeat);
  }
  return t;
}

const damask = () =>
  canvasTex(
    256,
    256,
    (g) => {
      g.fillStyle = "#4E3036";
      g.fillRect(0, 0, 256, 256);
      g.fillStyle = "rgba(122,70,74,0.55)";
      const motif = (x: number, y: number) => {
        g.save();
        g.translate(x, y);
        for (let i = 0; i < 4; i++) {
          g.rotate(Math.PI / 2);
          g.beginPath();
          g.ellipse(0, -26, 9, 22, 0, 0, Math.PI * 2);
          g.fill();
        }
        g.beginPath();
        g.arc(0, 0, 8, 0, Math.PI * 2);
        g.fill();
        g.restore();
      };
      motif(64, 64);
      motif(192, 192);
      g.fillStyle = "rgba(200,161,90,0.12)";
      for (const [x, y] of [
        [192, 64],
        [64, 192],
      ]) {
        g.beginPath();
        g.arc(x, y, 5, 0, Math.PI * 2);
        g.fill();
      }
    },
    [10, 4],
  );

const carpet = () =>
  canvasTex(1024, 768, (g) => {
    g.fillStyle = "#5A2428";
    g.fillRect(0, 0, 1024, 768);
    g.strokeStyle = "#C8A15A";
    g.lineWidth = 10;
    g.strokeRect(30, 30, 964, 708);
    g.lineWidth = 3;
    g.strokeRect(54, 54, 916, 660);
    g.fillStyle = "#3E1A1E";
    g.fillRect(70, 70, 884, 628);
    g.fillStyle = "rgba(200,161,90,0.22)";
    for (let y = 110; y < 680; y += 80)
      for (let x = 110 + ((y / 80) % 2) * 40; x < 920; x += 80) {
        g.save();
        g.translate(x, y);
        g.rotate(Math.PI / 4);
        g.fillRect(-9, -9, 18, 18);
        g.restore();
      }
    g.strokeStyle = "rgba(200,161,90,0.4)";
    g.lineWidth = 4;
    g.beginPath();
    g.ellipse(512, 384, 330, 210, 0, 0, Math.PI * 2);
    g.stroke();
  });

const painting = (seed: number) =>
  canvasTex(256, 192, (g) => {
    const sky = g.createLinearGradient(0, 0, 0, 192);
    sky.addColorStop(0, ["#C9925A", "#7E8FA0", "#B07A6A"][seed % 3]);
    sky.addColorStop(1, ["#E8C79A", "#C9B48E", "#E0B58C"][seed % 3]);
    g.fillStyle = sky;
    g.fillRect(0, 0, 256, 192);
    g.fillStyle = ["#5C6B48", "#4B5A4A", "#6A5040"][seed % 3];
    g.beginPath();
    g.moveTo(0, 140);
    for (let x = 0; x <= 256; x += 16) g.lineTo(x, 120 + Math.sin(x / 30 + seed) * 18);
    g.lineTo(256, 192);
    g.lineTo(0, 192);
    g.fill();
    g.fillStyle = "rgba(40,30,30,0.5)";
    g.fillRect(0, 165, 256, 27);
    g.fillStyle = "rgba(255,240,200,0.7)";
    g.beginPath();
    g.arc(60 + seed * 50, 50, 14, 0, Math.PI * 2);
    g.fill();
  });

function Wainscot({ length, walnut }: { length: number; walnut: THREE.Texture }) {
  const panels = Math.floor(length / 1.1);
  return (
    <group>
      <mesh position={[0, 0.55, 0]}>
        <boxGeometry args={[length, 1.1, 0.06]} />
        <meshStandardMaterial map={walnut} color="#5E4030" roughness={0.75} />
      </mesh>
      {Array.from({ length: panels }, (_, i) => (
        <mesh key={i} position={[(i - (panels - 1) / 2) * 1.1, 0.55, 0.04]}>
          <boxGeometry args={[0.86, 0.72, 0.03]} />
          <meshStandardMaterial map={walnut} color="#4A3022" roughness={0.6} />
        </mesh>
      ))}
      <mesh position={[0, 1.12, 0.05]}>
        <boxGeometry args={[length, 0.06, 0.08]} />
        <meshStandardMaterial map={walnut} color="#6E4E3A" roughness={0.5} />
      </mesh>
      <mesh position={[0, 0.05, 0.05]}>
        <boxGeometry args={[length, 0.1, 0.06]} />
        <meshStandardMaterial color="#2E1C14" roughness={0.6} />
      </mesh>
    </group>
  );
}

function Sconce({ position, rotation = 0 }: { position: [number, number, number]; rotation?: number }) {
  return (
    <group position={position} rotation={[0, rotation, 0]}>
      <mesh>
        <boxGeometry args={[0.1, 0.22, 0.03]} />
        <meshStandardMaterial color="#C8A15A" metalness={1} roughness={0.35} />
      </mesh>
      <mesh position={[0, 0.06, 0.08]} rotation={[0, 0, 0]}>
        <cylinderGeometry args={[0.05, 0.08, 0.12, 16, 1, true]} />
        <meshStandardMaterial color="#F1D9A8" emissive="#F2B54B" emissiveIntensity={1.2} side={THREE.DoubleSide} roughness={0.8} />
      </mesh>
      <mesh position={[0, 0.03, 0.08]}>
        <sphereGeometry args={[0.028, 12, 8]} />
        <meshBasicMaterial color={[4, 2.8, 1.4]} toneMapped={false} />
      </mesh>
    </group>
  );
}

function BackBar({ walnut }: { walnut: THREE.Texture }) {
  const bottles = useMemo(() => {
    const out: { p: [number, number, number]; c: string; h: number }[] = [];
    const colors = ["#3E5A2E", "#6A3A1E", "#8A6A2A", "#2E3E5A", "#5A1E24", "#C9B48E"];
    for (let shelf = 0; shelf < 3; shelf++)
      for (let i = 0; i < 12; i++) {
        const x = -1.6 + i * 0.29 + ((i * 7 + shelf) % 3) * 0.03;
        out.push({ p: [x, 1.3 + shelf * 0.42, 0.16], c: colors[(i + shelf * 2) % colors.length], h: 0.2 + ((i * 5 + shelf) % 4) * 0.03 });
      }
    return out;
  }, []);
  return (
    <group position={[0, FLOOR_Y, ROOM.back + 0.05]}>
      {/* mirror + shelves */}
      <mesh position={[0, 1.85, 0.03]}>
        <planeGeometry args={[3.8, 1.5]} />
        <meshStandardMaterial color="#2A1E1E" metalness={0.9} roughness={0.25} />
      </mesh>
      {[0, 1, 2].map((s) => (
        <group key={s}>
          <mesh position={[0, 1.18 + s * 0.42, 0.16]}>
            <boxGeometry args={[3.8, 0.03, 0.3]} />
            <meshStandardMaterial map={walnut} color="#6E4E3A" />
          </mesh>
          <mesh position={[0, 1.2 + s * 0.42, 0.3]}>
            <boxGeometry args={[3.7, 0.008, 0.01]} />
            <meshBasicMaterial color={[3, 2, 1]} toneMapped={false} />
          </mesh>
        </group>
      ))}
      {bottles.map((b, i) => (
        <group key={i} position={b.p}>
          <mesh position={[0, b.h / 2, 0]}>
            <cylinderGeometry args={[0.04, 0.045, b.h, 10]} />
            <meshStandardMaterial color={b.c} roughness={0.15} metalness={0.1} transparent opacity={0.85} />
          </mesh>
          <mesh position={[0, b.h + 0.04, 0]}>
            <cylinderGeometry args={[0.012, 0.02, 0.08, 8]} />
            <meshStandardMaterial color={b.c} roughness={0.15} />
          </mesh>
        </group>
      ))}
      {/* frame */}
      {[-1, 1].map((s) => (
        <mesh key={s} position={[s * 1.95, 1.9, 0.12]}>
          <boxGeometry args={[0.12, 1.75, 0.25]} />
          <meshStandardMaterial map={walnut} color="#5A3A26" />
        </mesh>
      ))}
      <mesh position={[0, 2.75, 0.14]}>
        <boxGeometry args={[4.1, 0.16, 0.3]} />
        <meshStandardMaterial map={walnut} color="#5A3A26" />
      </mesh>
      {/* counter */}
      <mesh position={[0, 0.53, 0.75]} castShadow receiveShadow>
        <boxGeometry args={[4.2, 1.06, 0.6]} />
        <meshStandardMaterial map={walnut} color="#5A3A26" roughness={0.6} />
      </mesh>
      <mesh position={[0, 1.08, 0.75]}>
        <boxGeometry args={[4.3, 0.05, 0.7]} />
        <meshPhysicalMaterial map={walnut} color="#7A5A44" clearcoat={1} clearcoatRoughness={0.1} />
      </mesh>
      <mesh position={[0, 0.18, 1.08]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.02, 0.02, 4.1, 12]} />
        <meshStandardMaterial color="#C8A15A" metalness={1} roughness={0.3} />
      </mesh>
      {/* stools */}
      {[-1.4, -0.45, 0.5, 1.45].map((x) => (
        <group key={x} position={[x, 0, 1.45]}>
          <mesh position={[0, 0.74, 0]}>
            <cylinderGeometry args={[0.19, 0.17, 0.08, 20]} />
            <meshStandardMaterial color="#6B2E2A" roughness={0.6} />
          </mesh>
          <mesh position={[0, 0.36, 0]}>
            <cylinderGeometry args={[0.025, 0.025, 0.72, 8]} />
            <meshStandardMaterial color="#C8A15A" metalness={1} roughness={0.35} />
          </mesh>
          <mesh position={[0, 0.01, 0]}>
            <cylinderGeometry args={[0.17, 0.17, 0.02, 16]} />
            <meshStandardMaterial color="#C8A15A" metalness={1} roughness={0.35} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

function Painting({ position, rotation, seed, walnut }: { position: [number, number, number]; rotation: number; seed: number; walnut: THREE.Texture }) {
  const tex = useMemo(() => painting(seed), [seed]);
  return (
    <group position={position} rotation={[0, rotation, 0]}>
      <mesh>
        <boxGeometry args={[1.0, 0.78, 0.05]} />
        <meshStandardMaterial color="#C8A15A" metalness={0.9} roughness={0.4} />
      </mesh>
      <mesh position={[0, 0, 0.03]}>
        <planeGeometry args={[0.86, 0.64]} />
        <meshStandardMaterial map={tex} roughness={0.85} />
      </mesh>
      <mesh position={[0, -0.47, 0.05]}>
        <boxGeometry args={[0.2, 0.05, 0.02]} />
        <meshStandardMaterial map={walnut} color="#3B2519" />
      </mesh>
    </group>
  );
}

function Clock({ walnut }: { walnut: THREE.Texture }) {
  return (
    <group position={[-ROOM.x + 0.35, FLOOR_Y, ROOM.back + 0.6]} rotation={[0, Math.PI / 4, 0]}>
      <mesh position={[0, 1.0, 0]} castShadow>
        <boxGeometry args={[0.5, 2.0, 0.32]} />
        <meshStandardMaterial map={walnut} color="#4A2E1E" roughness={0.5} />
      </mesh>
      <mesh position={[0, 2.12, 0]}>
        <boxGeometry args={[0.58, 0.28, 0.36]} />
        <meshStandardMaterial map={walnut} color="#5A3A26" roughness={0.5} />
      </mesh>
      <mesh position={[0, 1.7, 0.17]}>
        <circleGeometry args={[0.17, 32]} />
        <meshStandardMaterial color="#F1E6D0" roughness={0.6} />
      </mesh>
      <mesh position={[0, 1.7, 0.168]}>
        <ringGeometry args={[0.17, 0.2, 32]} />
        <meshStandardMaterial color="#C8A15A" metalness={1} roughness={0.35} />
      </mesh>
      <mesh position={[0, 0.95, 0.165]}>
        <planeGeometry args={[0.28, 0.8]} />
        <meshStandardMaterial color="#1E1416" roughness={0.2} metalness={0.4} />
      </mesh>
      <mesh position={[0, 0.75, 0.17]}>
        <circleGeometry args={[0.07, 24]} />
        <meshStandardMaterial color="#C8A15A" metalness={1} roughness={0.3} />
      </mesh>
    </group>
  );
}

function Curtains() {
  const geo = useMemo(() => {
    const g = new THREE.PlaneGeometry(1.6, 3.0, 48, 1);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getX(i) * 22) * 0.05);
    g.computeVertexNormals();
    return g;
  }, []);
  return (
    <group position={[ROOM.x - 0.08, FLOOR_Y + 1.55, -1.2]} rotation={[0, -Math.PI / 2, 0]}>
      {[-0.95, 0.95].map((x) => (
        <mesh key={x} geometry={geo} position={[x, 0, 0.1]}>
          <meshStandardMaterial color="#6B2228" roughness={0.9} />
        </mesh>
      ))}
      <mesh position={[0, 0, 0.0]}>
        <planeGeometry args={[1.2, 2.6]} />
        <meshStandardMaterial color="#2E3A4E" emissive="#33465E" emissiveIntensity={0.25} roughness={0.9} />
      </mesh>
      <mesh position={[0, 1.55, 0.16]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.025, 0.025, 3.6, 12]} />
        <meshStandardMaterial color="#C8A15A" metalness={1} roughness={0.35} />
      </mesh>
    </group>
  );
}

function Palm({ position }: { position: [number, number, number] }) {
  const leaves = useMemo(
    () =>
      Array.from({ length: 9 }, (_, i) => ({
        yaw: (i / 9) * Math.PI * 2 + (i % 2) * 0.3,
        tilt: 0.75 + (i % 3) * 0.2,
        len: 0.7 + (i % 4) * 0.08,
      })),
    [],
  );
  return (
    <group position={position}>
      <mesh position={[0, 0.25, 0]} castShadow>
        <cylinderGeometry args={[0.24, 0.18, 0.5, 20]} />
        <meshStandardMaterial color="#C8A15A" metalness={0.8} roughness={0.4} />
      </mesh>
      <mesh position={[0, 0.85, 0]}>
        <cylinderGeometry args={[0.04, 0.06, 0.8, 8]} />
        <meshStandardMaterial color="#6A5040" roughness={0.9} />
      </mesh>
      {leaves.map((l, i) => (
        <group key={i} position={[0, 1.25, 0]} rotation={[0, l.yaw, 0]}>
          <mesh rotation={[l.tilt, 0, 0]} position={[0, 0, l.len * 0.45]} scale={[0.14, 0.02, l.len]}>
            <sphereGeometry args={[0.5, 10, 6]} />
            <meshStandardMaterial color={i % 2 ? "#3F6A3E" : "#4E7A48"} roughness={0.8} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

function Armchair({ position, rotation }: { position: [number, number, number]; rotation: number }) {
  const leather = <meshStandardMaterial color="#5C2522" roughness={0.55} />;
  return (
    <group position={position} rotation={[0, rotation, 0]}>
      <mesh position={[0, 0.25, 0]} castShadow>
        <boxGeometry args={[0.85, 0.3, 0.8]} />
        {leather}
      </mesh>
      <mesh position={[0, 0.65, -0.33]} castShadow>
        <boxGeometry args={[0.85, 0.6, 0.18]} />
        {leather}
      </mesh>
      {[-1, 1].map((s) => (
        <mesh key={s} position={[s * 0.4, 0.45, 0]} castShadow>
          <capsuleGeometry args={[0.08, 0.6, 4, 12]} />
          {leather}
        </mesh>
      ))}
    </group>
  );
}

function DistantTable() {
  const geo = useMemo(() => {
    const felt = new THREE.ShapeGeometry(stadiumShape(0.8, 0.6), 32);
    felt.rotateX(-Math.PI / 2);
    const rail = new THREE.ExtrudeGeometry(
      (() => {
        const s = stadiumShape(0.98, 0.6);
        s.holes.push(new THREE.Path(stadiumShape(0.8, 0.6).getPoints(48).reverse()));
        return s;
      })(),
      { depth: 0.05, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.03, bevelSegments: 3, curveSegments: 24 },
    );
    rail.rotateX(-Math.PI / 2);
    return { felt, rail };
  }, []);
  return (
    <group position={[-3.0, 0, -2.6]} rotation={[0, 0.5, 0]}>
      <mesh geometry={geo.felt}>
        <meshStandardMaterial color="#244E40" roughness={1} />
      </mesh>
      <mesh geometry={geo.rail} position={[0, 0.0, 0]}>
        <meshStandardMaterial color="#5A2624" roughness={0.6} />
      </mesh>
      <mesh position={[0, -0.4, 0]}>
        <cylinderGeometry args={[0.12, 0.2, 0.76, 16]} />
        <meshStandardMaterial color="#3B2519" />
      </mesh>
      {[0, 1, 2, 3, 4, 5].map((i) => {
        const a = (i / 6) * Math.PI * 2;
        return (
          <group key={i} position={[Math.cos(a) * 1.5, FLOOR_Y, Math.sin(a) * 1.15]} rotation={[0, -a - Math.PI / 2, 0]}>
            <mesh position={[0, 0.45, 0]}>
              <boxGeometry args={[0.45, 0.08, 0.45]} />
              <meshStandardMaterial color="#5C2522" roughness={0.6} />
            </mesh>
            <mesh position={[0, 0.8, -0.2]}>
              <boxGeometry args={[0.45, 0.65, 0.07]} />
              <meshStandardMaterial color="#5C2522" roughness={0.6} />
            </mesh>
          </group>
        );
      })}
    </group>
  );
}

export function Room() {
  const [floorMap, floorNor, floorRough, walnut] = useTexture([
    "/assets/tex/wood_floor_worn_diffuse.jpg",
    "/assets/tex/wood_floor_worn_nor.jpg",
    "/assets/tex/wood_floor_worn_rough.jpg",
    "/assets/tex/american_walnut_veneer_diffuse.jpg",
  ]);
  const tex = useMemo(() => {
    for (const t of [floorMap, floorNor, floorRough]) {
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.repeat.set(5, 5);
    }
    floorMap.colorSpace = THREE.SRGBColorSpace;
    walnut.colorSpace = THREE.SRGBColorSpace;
    return { wall: damask(), carpet: carpet() };
  }, [floorMap, floorNor, floorRough, walnut]);

  const W = ROOM.x * 2;
  const D = ROOM.front - ROOM.back;
  const wallH = ROOM.height;
  return (
    <group>
      <StaticMerge>
      {/* floor + carpet */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, FLOOR_Y, 0]} receiveShadow>
        <planeGeometry args={[W, D + 1]} />
        <meshStandardMaterial map={floorMap} normalMap={floorNor} roughnessMap={floorRough} color="#8A6A55" />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, FLOOR_Y + 0.005, 0.1]} receiveShadow>
        <planeGeometry args={[5.4, 4.0]} />
        <meshStandardMaterial map={tex.carpet} roughness={0.95} />
      </mesh>
      {/* ceiling */}
      <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, FLOOR_Y + wallH, 0]}>
        <planeGeometry args={[W, D + 1]} />
        <meshStandardMaterial color="#2E1E1E" roughness={0.9} />
      </mesh>
      {/* walls: back, left, right, front */}
      {(
        [
          [0, ROOM.back, 0, W],
          [-ROOM.x, 0, Math.PI / 2, D],
          [ROOM.x, 0, -Math.PI / 2, D],
          [0, ROOM.front, Math.PI, W],
        ] as const
      ).map(([x, z, r, len], i) => (
        <group key={i} position={[x, FLOOR_Y, z]} rotation={[0, r, 0]}>
          <mesh position={[0, wallH / 2, 0]}>
            <planeGeometry args={[len, wallH]} />
            <meshStandardMaterial map={tex.wall} roughness={0.85} />
          </mesh>
          <Wainscot length={len} walnut={walnut} />
          <mesh position={[0, wallH - 0.1, 0.05]}>
            <boxGeometry args={[len, 0.2, 0.1]} />
            <meshStandardMaterial map={walnut} color="#4A3022" />
          </mesh>
        </group>
      ))}
      <BackBar walnut={walnut} />
      <Clock walnut={walnut} />
      <Curtains />
      <Painting position={[-ROOM.x + 0.04, 1.2, -1.0]} rotation={Math.PI / 2} seed={0} walnut={walnut} />
      <Painting position={[-ROOM.x + 0.04, 1.2, 1.4]} rotation={Math.PI / 2} seed={1} walnut={walnut} />
      <Painting position={[ROOM.x - 0.04, 1.2, 1.6]} rotation={-Math.PI / 2} seed={2} walnut={walnut} />
      <Sconce position={[-2.6, 1.15, ROOM.back + 0.03]} />
      <Sconce position={[2.6, 1.15, ROOM.back + 0.03]} />
      <Sconce position={[-ROOM.x + 0.03, 1.2, 0.2]} rotation={Math.PI / 2} />
      <Sconce position={[ROOM.x - 0.03, 1.2, 0.2]} rotation={-Math.PI / 2} />
      <Sconce position={[-ROOM.x + 0.03, 1.2, -2.4]} rotation={Math.PI / 2} />
      <Sconce position={[ROOM.x - 0.03, 1.2, 2.9]} rotation={-Math.PI / 2} />
      <Palm position={[ROOM.x - 0.6, FLOOR_Y, ROOM.back + 0.6]} />
      <Palm position={[-ROOM.x + 0.6, FLOOR_Y, 2.6]} />
      <Armchair position={[3.9, FLOOR_Y, 0.9]} rotation={-Math.PI / 2 - 0.3} />
      <Armchair position={[3.9, FLOOR_Y, -0.1]} rotation={-Math.PI / 2 + 0.3} />
      <DistantTable />
      </StaticMerge>
      {/* Built assets (npm run asset): three bottles on the bar counter. */}
      <Prop name="wine_bottles" size={[0.68, 0.33, 0.08]} position={[-1.1, FLOOR_Y + 1.06, ROOM.back + 0.8]} rotation={[0, 0.25, 0]} />
      {/* warm practical light from the bar and sconces */}
      <pointLight position={[0, 1.4, ROOM.back + 0.9]} color="#F2B54B" intensity={4} distance={6} decay={2} />
      <pointLight position={[-ROOM.x + 0.5, 1.4, -1]} color="#F2B54B" intensity={2.5} distance={5} decay={2} />
      <pointLight position={[ROOM.x - 0.5, 1.4, 0.6]} color="#F2B54B" intensity={2.5} distance={5} decay={2} />
    </group>
  );
}
