// Lights and surroundings for each place.
import { useMemo } from "react";
import * as THREE from "three";
import { Sparkles } from "@react-three/drei";
import { Mat, useLook } from "./Mat";
import { FLOOR_Y } from "./Table";
import { nebula, stripes, woodPlanks } from "./textures";

export function Lights() {
  const { theme: t } = useLook();
  return (
    <>
      <hemisphereLight args={[t.hemi.sky, t.hemi.ground, t.hemi.intensity]} />
      <directionalLight
        position={t.keyLight.position}
        intensity={t.keyLight.intensity}
        color={t.keyLight.color}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-8}
        shadow-camera-right={8}
        shadow-camera-top={8}
        shadow-camera-bottom={-8}
        shadow-camera-near={1}
        shadow-camera-far={30}
        shadow-bias={-0.0004}
        shadow-normalBias={0.02}
      />
      <directionalLight position={t.fill.position} intensity={t.fill.intensity} color={t.fill.color} />
    </>
  );
}

export function Surroundings() {
  const { theme } = useLook();
  switch (theme.id) {
    case "gameshow":
      return <GameShowSet />;
    case "tavern":
      return <TavernSet />;
    case "paper":
      return <PaperSet />;
    case "space":
      return <SpaceSet />;
  }
}

function GameShowSet() {
  const { theme: t } = useLook();
  return (
    <group>
      <mesh position-y={FLOOR_Y - 0.05} receiveShadow>
        <cylinderGeometry args={[14, 14, 0.1, 64]} />
        <Mat color={t.floor} rough={0.6} outline={false} />
      </mesh>
      {[
        [6.2, "#C8413B"],
        [5.4, "#E9B949"],
        [4.8, "#2F8F8A"],
      ].map(([r, c], i) => (
        <mesh key={i} position-y={FLOOR_Y + 0.01 + i * 0.012} receiveShadow>
          <cylinderGeometry args={[r as number, r as number, 0.02, 64]} />
          <Mat color={c as string} clearcoat={0.8} rough={0.3} outline={false} />
        </mesh>
      ))}
      <mesh position-y={2.6}>
        <cylinderGeometry args={[11, 11, 9, 64, 1, true]} />
        <Mat map={stripes("#E2703A", "#F1E4C8")} color="#D9C2B0" side={THREE.BackSide} rough={0.8} outline={false} />
      </mesh>
      {Array.from({ length: 9 }, (_, i) => {
        const a = Math.PI + 0.35 + (i / 8) * (Math.PI - 0.7);
        return (
          <mesh key={i} position={[Math.cos(a) * 10.5, 1.0, Math.sin(a) * 10.5]}>
            <sphereGeometry args={[0.35, 16, 12]} />
            <Mat basic color="#FFE6B0" glow={2.2} />
          </mesh>
        );
      })}
      <spotLight position={[0, 9, 2]} angle={0.5} penumbra={0.7} intensity={60} color="#FFE6C2" decay={2} />
    </group>
  );
}

function TavernSet() {
  const { theme: t } = useLook();
  const planks = woodPlanks();
  return (
    <group>
      <mesh rotation-x={-Math.PI / 2} position-y={FLOOR_Y} receiveShadow>
        <planeGeometry args={[30, 30]} />
        <Mat map={planks} color="#E8C49C" rough={0.85} outline={false} />
      </mesh>
      {/* back wall + side wall */}
      <mesh position={[0, 3, -8]} receiveShadow>
        <planeGeometry args={[30, 12]} />
        <Mat color="#B89A78" rough={0.95} outline={false} />
      </mesh>
      <mesh position={[-8, 3, 0]} rotation-y={Math.PI / 2} receiveShadow>
        <planeGeometry args={[30, 12]} />
        <Mat color="#A88A6A" rough={0.95} outline={false} />
      </mesh>
      {[-6, -2, 2, 6].map((x) => (
        <mesh key={x} position={[x, 3, -7.85]} castShadow>
          <boxGeometry args={[0.35, 12, 0.3]} />
          <Mat color="#6B4329" />
        </mesh>
      ))}
      {/* window with cool light */}
      <group position={[-7.9, 2.4, -2]} rotation-y={Math.PI / 2}>
        <mesh>
          <planeGeometry args={[2.6, 2.2]} />
          <Mat basic color="#BFD9F5" glow={1.3} />
        </mesh>
        <mesh position-z={0.05}>
          <boxGeometry args={[0.12, 2.3, 0.1]} />
          <Mat color="#5B3A29" />
        </mesh>
        <mesh position-z={0.05}>
          <boxGeometry args={[2.7, 0.12, 0.1]} />
          <Mat color="#5B3A29" />
        </mesh>
      </group>
      {/* hanging lantern */}
      <group position={[0, 3.4, 0]}>
        <mesh position-y={1.4}>
          <cylinderGeometry args={[0.02, 0.02, 2.8, 6]} />
          <Mat color="#3A2A20" outline={false} />
        </mesh>
        <mesh castShadow={false}>
          <cylinderGeometry args={[0.28, 0.34, 0.5, 6]} />
          <Mat color={t.trim} metal={0.8} rough={0.35} transparent opacity={0.35} outline={false} />
        </mesh>
        <mesh>
          <sphereGeometry args={[0.16, 16, 12]} />
          <Mat basic color="#FFD08A" glow={3} />
        </mesh>
        <mesh position-y={0.32}>
          <coneGeometry args={[0.38, 0.25, 6]} />
          <Mat color={t.trim} metal={0.8} rough={0.35} />
        </mesh>
        <pointLight intensity={14} distance={14} decay={2} color="#FFC07A" position-y={-0.2} />
      </group>
      {/* barrel with tankard */}
      <group position={[-5.4, FLOOR_Y, -3.6]}>
        <mesh position-y={0.7} castShadow receiveShadow>
          <cylinderGeometry args={[0.7, 0.7, 1.4, 20]} />
          <Mat color="#8A5A3B" />
        </mesh>
        {[0.25, 1.15].map((y) => (
          <mesh key={y} position-y={y} castShadow>
            <torusGeometry args={[0.71, 0.04, 8, 32]} />
            <Mat color={t.trim} metal={0.8} rough={0.4} />
          </mesh>
        ))}
        <mesh position={[0.1, 1.62, 0.1]} castShadow>
          <cylinderGeometry args={[0.18, 0.2, 0.42, 16]} />
          <Mat color="#C9A14A" metal={0.6} rough={0.4} />
        </mesh>
      </group>
      <Sparkles count={70} scale={[10, 4, 8]} position={[0, 1.5, 0]} size={2.2} speed={0.25} opacity={0.55} color="#FFE2B0" />
    </group>
  );
}

function hillShape(width: number, height: number, waves: number, phase: number) {
  const s = new THREE.Shape();
  s.moveTo(-width / 2, 0);
  const steps = 48;
  for (let i = 0; i <= steps; i++) {
    const x = -width / 2 + (i / steps) * width;
    const y = height + Math.sin((i / steps) * Math.PI * waves + phase) * 0.6 + Math.sin(i * 0.9) * 0.08;
    s.lineTo(x, y);
  }
  s.lineTo(width / 2, 0);
  s.lineTo(-width / 2, 0);
  return new THREE.ExtrudeGeometry(s, { depth: 0.05, bevelEnabled: false });
}

function PaperSet() {
  const { theme: t } = useLook();
  const hills = useMemo(
    () => [
      { g: hillShape(34, 2.3, 3, 0.4), z: -10, c: "#3E7F6E" },
      { g: hillShape(34, 1.6, 4, 1.7), z: -8.6, c: "#5E9C76" },
      { g: hillShape(34, 0.9, 5, 2.9), z: -7.2, c: "#7FB77E" },
    ],
    [],
  );
  const cloud = useMemo(() => {
    const s = new THREE.Shape();
    s.moveTo(-1.4, 0);
    s.absarc(-0.8, 0.25, 0.55, Math.PI, 0, true);
    s.absarc(0.1, 0.5, 0.75, Math.PI, 0, true);
    s.absarc(1.0, 0.25, 0.5, Math.PI, 0, true);
    s.lineTo(-1.4, 0);
    return new THREE.ExtrudeGeometry(s, { depth: 0.04, bevelEnabled: false });
  }, []);
  return (
    <group>
      <mesh rotation-x={-Math.PI / 2} position-y={FLOOR_Y} receiveShadow>
        <planeGeometry args={[40, 40]} />
        <Mat color={t.floor} rough={1} outline={false} />
      </mesh>
      {[
        [5.4, 4.3, "#D98B7A"],
        [5.0, 3.9, "#F4E9D8"],
        [4.6, 3.5, "#7FA8C9"],
      ].map(([rx, rz, c], i) => (
        <mesh key={i} position-y={FLOOR_Y + 0.01 + i * 0.012} scale={[rx as number, 1, rz as number]} receiveShadow>
          <cylinderGeometry args={[1, 1, 0.012, 64]} />
          <Mat color={c as string} rough={1} outline={false} />
        </mesh>
      ))}
      {hills.map((h, i) => (
        <mesh key={i} geometry={h.g} position={[0, FLOOR_Y, h.z]} castShadow receiveShadow>
          <Mat color={h.c} rough={1} outlineWidth={0.04} />
        </mesh>
      ))}
      <mesh position={[4.5, 0.5, -10.5]}>
        <circleGeometry args={[1.3, 48]} />
        <Mat color="#F6C35B" rough={1} />
      </mesh>
      {[
        [-6.5, 0.2, -10.3, 1.1],
        [-1.5, 0.5, -10.4, 0.8],
        [8.5, 0.1, -10.3, 0.9],
      ].map(([x, y, z, s], i) => (
        <mesh key={i} geometry={cloud} position={[x, y, z]} scale={s} castShadow>
          <Mat color="#FBF6EC" rough={1} outlineWidth={0.03} />
        </mesh>
      ))}
    </group>
  );
}

function SpaceSet() {
  const { theme: t } = useLook();
  return (
    <group>
      <mesh position-y={FLOOR_Y - 0.05} receiveShadow>
        <cylinderGeometry args={[12, 12, 0.1, 64]} />
        <Mat color={t.floor} rough={0.35} clearcoat={0.6} outline={false} />
      </mesh>
      <mesh position-y={FLOOR_Y + 0.01} rotation-x={-Math.PI / 2}>
        <ringGeometry args={[5.6, 5.8, 96]} />
        <Mat basic color={t.accent} glow={1.6} />
      </mesh>
      <mesh position-y={3}>
        <cylinderGeometry args={[11, 11, 10, 64, 1, true]} />
        <Mat color="#A79FD0" side={THREE.BackSide} rough={0.6} outline={false} />
      </mesh>
      <group position={[0, 0.9, -10.6]}>
        <mesh>
          <circleGeometry args={[3.4, 64]} />
          <Mat basic map={nebula()} color="#FFFFFF" />
        </mesh>
        <mesh>
          <torusGeometry args={[3.4, 0.3, 16, 80]} />
          <Mat color={t.trim} metal={0.9} rough={0.25} />
        </mesh>
      </group>
      {[-1, 1].map((s) => (
        <group key={s} position={[s * 8.6, 0.9, -6.4]} rotation-y={-s * 0.9}>
          <mesh>
            <circleGeometry args={[1.1, 48]} />
            <Mat basic map={nebula()} color="#D9D2FF" />
          </mesh>
          <mesh>
            <torusGeometry args={[1.1, 0.16, 12, 48]} />
            <Mat color={t.trim} metal={0.9} rough={0.25} />
          </mesh>
        </group>
      ))}
      {[
        [-5.5, 1.8, -5, "#F5A3C7"],
        [6, 2.2, -4, "#9FF5DC"],
        [3.5, 1.4, -7.5, "#FFD38A"],
      ].map(([x, y, z, c], i) => (
        <mesh key={i} position={[x as number, y as number, z as number]}>
          <sphereGeometry args={[0.28, 20, 14]} />
          <Mat basic color={c as string} glow={2} />
        </mesh>
      ))}
    </group>
  );
}
