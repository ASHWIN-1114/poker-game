// Placeholder characters, one style per place. Seat 0 is "you" (camera side) and has no body.
import * as THREE from "three";
import { Billboard } from "@react-three/drei";
import { INK, Mat, useLook } from "./Mat";
import type { Layout } from "./layout";
import { SEATS } from "./layout";

export function Avatars({ layout, register }: { layout: Layout; register: (seat: number, g: THREE.Group | null) => void }) {
  const { theme } = useLook();
  return (
    <>
      {Array.from({ length: SEATS }, (_, s) =>
        s === 0 ? null : (
          <group key={s} position={[layout.seat[s].x, 0, layout.seat[s].z]} rotation-y={layout.facing[s]}>
            {/* Paper cut-outs face the camera like a diorama; everyone else faces the table. */}
            <group rotation-y={theme.id === "paper" ? -layout.facing[s] : 0}>
              <group ref={(g) => register(s, g)}>
                <Character color={theme.avatars[s]} />
              </group>
            </group>
            <Furniture />
            <PortraitSlot />
          </group>
        ),
      )}
    </>
  );
}

function Eyes({ z = 0.3 }: { z?: number }) {
  return (
    <>
      {[-1, 1].map((s) => (
        <group key={s} position={[s * 0.12, 0.62, z]}>
          <mesh>
            <sphereGeometry args={[0.075, 16, 12]} />
            <Mat color="#FFFFFF" rough={0.4} outline={false} />
          </mesh>
          <mesh position-z={0.06}>
            <sphereGeometry args={[0.04, 12, 10]} />
            <Mat color={INK} rough={0.3} outline={false} />
          </mesh>
        </group>
      ))}
    </>
  );
}

function Character({ color }: { color: string }) {
  const { theme: t } = useLook();
  const body = (
    <mesh position-y={0.32} castShadow>
      <capsuleGeometry args={[0.34, 0.5, 8, 20]} />
      <Mat color={color} rough={t.id === "paper" ? 1 : 0.55} clearcoat={t.id === "gameshow" ? 0.4 : 0} />
    </mesh>
  );

  switch (t.id) {
    case "gameshow":
      return (
        <group>
          {body}
          <Eyes />
          {[-1, 1].map((s) => (
            <mesh key={s} position={[s * 0.09, 0.22, 0.34]} rotation-z={(s * Math.PI) / 2}>
              <coneGeometry args={[0.08, 0.16, 12]} />
              <Mat color="#C8413B" clearcoat={1} rough={0.3} outline={false} />
            </mesh>
          ))}
        </group>
      );
    case "tavern":
      return (
        <group>
          {body}
          <Eyes z={0.29} />
          {[-1, 1].map((s) => (
            <mesh key={s} position={[s * 0.22, 0.93, 0]} scale={[1, 1.3, 0.6]} castShadow>
              <sphereGeometry args={[0.13, 16, 12]} />
              <Mat color={color} rough={0.7} />
            </mesh>
          ))}
          <mesh position={[0, 0.46, 0.31]} scale={[1.2, 0.85, 0.8]}>
            <sphereGeometry args={[0.12, 16, 12]} />
            <Mat color="#F0DEC0" rough={0.7} outline={false} />
          </mesh>
          <mesh position={[0, 0.5, 0.41]}>
            <sphereGeometry args={[0.04, 10, 8]} />
            <Mat color={INK} outline={false} />
          </mesh>
        </group>
      );
    case "paper":
      return (
        <group>
          <group scale={[1, 1, 0.22]}>
            {body}
            <Eyes />
            {[-1, 1].map((s) => (
              <mesh key={s} position={[s * 0.2, 0.46, 0.3]}>
                <sphereGeometry args={[0.06, 12, 8]} />
                <Mat color="#F2A0A0" outline={false} />
              </mesh>
            ))}
          </group>
          {/* cardboard stand behind the cut-out */}
          <mesh position={[0, 0.05, -0.16]} rotation-x={-0.3} castShadow>
            <boxGeometry args={[0.28, 0.66, 0.02]} />
            <Mat color="#C9B79A" />
          </mesh>
        </group>
      );
    case "space":
      return (
        <group>
          {body}
          <Eyes />
          <mesh position-y={0.58}>
            <sphereGeometry args={[0.46, 32, 20]} />
            <Mat color="#E8F7FF" transparent opacity={0.22} rough={0.05} clearcoat={1} outline={false} />
          </mesh>
          <mesh position-y={1.12}>
            <cylinderGeometry args={[0.015, 0.015, 0.22, 6]} />
            <Mat color="#D8DEE9" metal={0.9} rough={0.3} outline={false} />
          </mesh>
          <mesh position-y={1.25}>
            <sphereGeometry args={[0.05, 12, 8]} />
            <Mat basic color="#9FF5DC" glow={2.5} />
          </mesh>
        </group>
      );
  }
}

function Furniture() {
  const { theme: t } = useLook();
  switch (t.id) {
    case "gameshow":
      return (
        <group position-z={0.5}>
          <mesh position-y={-0.1} castShadow receiveShadow>
            <boxGeometry args={[0.86, 0.66, 0.34]} />
            <Mat color={t.base} rough={0.45} clearcoat={0.6} />
          </mesh>
          <mesh position-y={0.25}>
            <boxGeometry args={[0.92, 0.05, 0.4]} />
            <Mat color={t.trim} metal={0.85} rough={0.3} outlineWidth={0.012} />
          </mesh>
          <mesh position={[0, -0.05, 0.172]}>
            <planeGeometry args={[0.62, 0.22]} />
            <Mat basic color="#7FE0D6" glow={1.4} />
          </mesh>
        </group>
      );
    case "tavern":
      return (
        <group position-z={-0.42}>
          <mesh position-y={0.25} castShadow>
            <boxGeometry args={[0.8, 1.15, 0.1]} />
            <Mat color={t.rail} rough={0.7} />
          </mesh>
          {[-1, 1].map((s) => (
            <mesh key={s} position={[s * 0.4, 0.85, 0]}>
              <sphereGeometry args={[0.07, 12, 8]} />
              <Mat color={t.trim} metal={0.8} rough={0.35} />
            </mesh>
          ))}
        </group>
      );
    case "paper":
      return null;
    case "space":
      return (
        <mesh position-y={-0.32} rotation-x={Math.PI / 2}>
          <torusGeometry args={[0.36, 0.05, 12, 40]} />
          <Mat basic color={t.accent} glow={2} />
        </mesh>
      );
  }
}

/** Reserved for the future webcam: one slot above every seat. */
function PortraitSlot() {
  const { theme: t } = useLook();
  return (
    <Billboard position={[0, 1.5, -0.2]} scale={0.8}>
      <mesh>
        <circleGeometry args={[0.22, 40]} />
        <Mat color={t.id === "space" ? "#4D4F8F" : "#5A4A5A"} rough={0.8} outline={false} />
      </mesh>
      <mesh position-z={0.005}>
        <ringGeometry args={[0.22, 0.27, 40]} />
        <Mat color={t.trim} metal={t.id === "paper" ? 0 : 0.7} rough={0.35} outline={false} />
      </mesh>
    </Billboard>
  );
}
