// "Table Folk": chunky seated characters built from smooth shapes, so they share the room's
// light. Every option in the avatar schema changes the model. Unit geometries are shared and
// scaled; materials are cached by colour, so 15 characters cost little memory.
import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { SKIN_TONES, type Avatar } from "@poker/protocol";
import type { Mood } from "../../state/stage";
import { StaticMerge } from "../room/StaticMerge";

// --- shared geometry and materials ---------------------------------------------------------

const G = {
  sphere: new THREE.SphereGeometry(1, 28, 20),
  lowSphere: new THREE.SphereGeometry(1, 12, 8),
  cap: new THREE.SphereGeometry(1, 28, 14, 0, Math.PI * 2, 0, Math.PI * 0.5),
  capDeep: new THREE.SphereGeometry(1, 28, 16, 0, Math.PI * 2, 0, Math.PI * 0.62),
  capsule: new THREE.CapsuleGeometry(0.5, 1, 8, 16),
  cylinder: new THREE.CylinderGeometry(1, 1, 1, 28),
  cone: new THREE.ConeGeometry(1, 1, 16),
  box: new THREE.BoxGeometry(1, 1, 1),
  torusHalf: new THREE.TorusGeometry(1, 0.22, 8, 20, Math.PI),
  torus: new THREE.TorusGeometry(1, 0.08, 8, 32),
  ring: new THREE.TorusGeometry(1, 0.12, 8, 24),
  halfDisc: new THREE.CircleGeometry(1, 20, Math.PI, Math.PI),
  disc: new THREE.CircleGeometry(1, 20),
};

const mats = new Map<string, THREE.Material>();
function mat(kind: "skin" | "fabric" | "hair" | "shiny" | "metal" | "eye" | "glass" | "blush", color: string) {
  const key = kind + color;
  let m = mats.get(key);
  if (!m) {
    const c = new THREE.Color(color);
    switch (kind) {
      case "skin":
        m = new THREE.MeshStandardMaterial({ color: c, roughness: 0.62, emissive: c.clone().multiplyScalar(0.06) });
        break;
      case "fabric":
        m = new THREE.MeshStandardMaterial({ color: c, roughness: 0.88 });
        break;
      case "hair":
        m = new THREE.MeshStandardMaterial({ color: c, roughness: 0.72 });
        break;
      case "shiny":
        m = new THREE.MeshStandardMaterial({ color: c, roughness: 0.25 });
        break;
      case "metal":
        m = new THREE.MeshStandardMaterial({ color: c, roughness: 0.35, metalness: 1 });
        break;
      case "eye":
        m = new THREE.MeshStandardMaterial({ color: c, roughness: 0.3 });
        break;
      case "glass":
        m = new THREE.MeshStandardMaterial({ color: c, roughness: 0.1, metalness: 0.4 });
        break;
      case "blush":
        m = new THREE.MeshStandardMaterial({ color: c, roughness: 0.9, transparent: true, opacity: 0.45, depthWrite: false });
        break;
    }
    mats.set(key, m!);
  }
  return m!;
}

const hawaiianTex = new Map<string, THREE.Texture>();
function hawaiian(base: string, accent: string) {
  const key = base + accent;
  let t = hawaiianTex.get(key);
  if (!t) {
    const c = document.createElement("canvas");
    c.width = c.height = 256;
    const g = c.getContext("2d")!;
    g.fillStyle = base;
    g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 14; i++) {
      const x = (i * 97) % 256;
      const y = (i * 61 + (i % 3) * 40) % 256;
      g.fillStyle = i % 2 ? accent : "#F1E6D0";
      for (let p = 0; p < 5; p++) {
        const a = (p / 5) * Math.PI * 2;
        g.beginPath();
        g.ellipse(x + Math.cos(a) * 9, y + Math.sin(a) * 9, 8, 5, a, 0, Math.PI * 2);
        g.fill();
      }
      g.fillStyle = "#E8B54A";
      g.beginPath();
      g.arc(x, y, 4, 0, Math.PI * 2);
      g.fill();
    }
    t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(2, 1);
    hawaiianTex.set(key, t);
  }
  return t;
}
const hawaiianMats = new Map<string, THREE.Material>();
const hawaiianMat = (base: string, accent: string) => {
  const key = base + accent;
  let m = hawaiianMats.get(key);
  if (!m) {
    m = new THREE.MeshStandardMaterial({ map: hawaiian(base, accent), roughness: 0.85 });
    hawaiianMats.set(key, m);
  }
  return m;
};

const darken = (hex: string, k: number) => "#" + new THREE.Color(hex).multiplyScalar(k).getHexString();

type V3 = [number, number, number];
const P = ({ g, m, p = [0, 0, 0], s = [1, 1, 1], r = [0, 0, 0], shadow = true }: { g: THREE.BufferGeometry; m: THREE.Material; p?: V3; s?: V3 | number; r?: V3; shadow?: boolean }) => (
  <mesh geometry={g} material={m} position={p} scale={s} rotation={r} castShadow={shadow} />
);

// --- the character -------------------------------------------------------------------------

export interface CharacterProps {
  avatar: Avatar;
  /** Read each frame: current mood and when it started (performance.now ms). */
  moodRef: React.RefObject<{ mood: Mood; at: number; folded: boolean; thinking: boolean; away: boolean; look: THREE.Vector3 | null }>;
  seed?: number;
}

const HEAD_Y = 0.56;
const HEAD_R = 0.15;

export function Character({ avatar: a, moodRef, seed = 0 }: CharacterProps) {
  const body = useRef<THREE.Group>(null!);
  const torso = useRef<THREE.Group>(null!);
  const head = useRef<THREE.Group>(null!);
  const eyes = useRef<THREE.Group>(null!);
  const armL = useRef<THREE.Group>(null!);
  const armR = useRef<THREE.Group>(null!);
  const sweat = useRef<THREE.Mesh>(null!);
  const anim = useMemo(() => ({ nextBlink: 1 + seed * 0.7, blinkUntil: 0, lean: 0, lift: 0, headYaw: 0, headPitch: 0, arms: 0 }), [seed]);

  const skin = SKIN_TONES[a.skin];
  const skinM = mat("skin", skin);
  const hairM = mat("hair", a.hairColor);
  const width = a.body === "slim" ? 0.86 : a.body === "broad" ? 1.22 : 1;
  const outfitM = a.outfit === "hawaiian" ? hawaiianMat(a.outfitColor, a.accentColor) : mat("fabric", a.outfitColor);
  const sleeveM = a.outfit === "waistcoat" ? mat("fabric", "#EFE6D2") : outfitM;
  const accentM = mat("fabric", a.accentColor);
  const headScale: V3 = a.head === "oval" ? [0.92, 1.1, 0.95] : a.head === "pear" ? [0.94, 1.02, 0.95] : a.head === "square" ? [1.04, 0.98, 1] : [1, 1, 1];
  const faceZ = HEAD_R * headScale[2];
  const top = HEAD_R * headScale[1];

  useFrame(({ clock }, dt) => {
    const t = clock.elapsedTime + seed * 1.37;
    const now = performance.now();
    const m = moodRef.current;
    const since = m ? (now - m.at) / 1000 : 99;
    const k = Math.min(1, dt * 7);

    // Targets from mood
    let lean = 0;
    let lift = 0;
    let arms = 0;
    let pitch = 0;
    if (m) {
      if (m.mood === "bet" && since < 0.9) lean = 0.16 * Math.sin(Math.min(1, since / 0.9) * Math.PI);
      if (m.mood === "allin" && since < 1.6) {
        lean = 0.26;
        arms = 1;
      }
      if (m.folded) lean = -0.1;
      if (m.mood === "fold" && since < 0.6) pitch = -0.2;
      if (m.mood === "win" && since < 2.6) {
        lift = Math.abs(Math.sin(since * 9)) * 0.045 * (1 - since / 2.6);
        arms = -1;
      }
      if (m.mood === "lose" && since < 2.6) {
        lean = 0.12;
        pitch = 0.35;
      }
      if (m.away) {
        lean = -0.06;
        pitch = 0.45;
      }
    }
    anim.lean += (lean - anim.lean) * k;
    anim.lift += (lift - anim.lift) * Math.min(1, dt * 14);
    anim.arms += (arms - anim.arms) * k;

    body.current.rotation.x = anim.lean;
    body.current.position.y = anim.lift;
    torso.current.scale.y = 1 + Math.sin(t * 1.7) * 0.012;

    // Head: idle sway, look at the player to act, nod while thinking
    let yaw = Math.sin(t * 0.45) * 0.12;
    if (m?.look) {
      const local = head.current.parent!.worldToLocal(m.look.clone());
      yaw = THREE.MathUtils.clamp(Math.atan2(local.x, local.z), -0.75, 0.75);
    }
    if (m?.thinking) {
      yaw = Math.sin(t * 0.9) * 0.18;
      pitch += 0.12 + Math.sin(t * 2.1) * 0.03;
    }
    anim.headYaw += (yaw - anim.headYaw) * Math.min(1, dt * 3);
    anim.headPitch += (pitch - anim.headPitch) * k;
    head.current.rotation.set(anim.headPitch, anim.headYaw, Math.sin(t * 0.7) * 0.03);

    // Arms: rest on the rail; push forward on all-in; up on a win
    const armRot = anim.arms > 0 ? -anim.arms * 0.35 : anim.arms * -1.5;
    armL.current.rotation.x = armRot;
    armR.current.rotation.x = armRot + (anim.arms < 0 ? Math.sin(t * 12) * 0.15 : 0);

    // Blink
    if (clock.elapsedTime > anim.nextBlink) {
      anim.blinkUntil = clock.elapsedTime + 0.12;
      anim.nextBlink = clock.elapsedTime + 2.5 + ((seed * 7.3 + clock.elapsedTime) % 3);
    }
    const shut = clock.elapsedTime < anim.blinkUntil || m?.away;
    eyes.current.scale.y = shut ? 0.12 : 1;

    sweat.current.visible = !!m?.thinking && since > 0;
    if (sweat.current.visible) sweat.current.position.y = top * 0.6 - ((t * 0.25) % 0.12);
  });

  return (
    <group>
      {/* Chair back */}
      <P g={G.capsule} m={mat("fabric", "#5C2522")} p={[0, 0.2, -0.2]} s={[0.38 * Math.max(1, width), 0.26, 0.07]} />
      <P g={G.cylinder} m={mat("metal", "#C8A15A")} p={[0, 0.46, -0.2]} s={[0.012, 0.3 * Math.max(1, width), 0.012]} r={[0, 0, Math.PI / 2]} />

      <group ref={body}>
        {/* Torso */}
        <group ref={torso}>
          <StaticMerge>
            <P g={G.capsule} m={outfitM} p={[0, 0.17, 0]} s={[0.29 * width, 0.27, 0.22]} />
            <Outfit a={a} width={width} />
          </StaticMerge>
        </group>

        {/* Arms: shoulder → forearm resting on the rail, hands near the felt edge */}
        {[-1, 1].map((side) => (
          <group key={side} ref={side < 0 ? armL : armR} position={[side * 0.15 * width, 0.31, 0.02]}>
            <StaticMerge>
              <P g={G.capsule} m={sleeveM} p={[side * 0.03, -0.09, 0.03]} s={[0.085, 0.16, 0.085]} r={[0.35, 0, side * -0.25]} />
              <P g={G.capsule} m={sleeveM} p={[side * 0.0, -0.17, 0.15]} s={[0.08, 0.17, 0.08]} r={[Math.PI / 2 - 0.15, 0, side * 0.35]} />
              <P g={G.sphere} m={skinM} p={[side * -0.04, -0.18, 0.27]} s={[0.045, 0.035, 0.052]} />
            </StaticMerge>
          </group>
        ))}

        {/* Head */}
        <group ref={head} position={[0, HEAD_Y, 0.01]}>
<StaticMerge>
          <P g={G.sphere} m={skinM} s={[HEAD_R * headScale[0], HEAD_R * headScale[1], HEAD_R * headScale[2]]} />
          {a.head === "pear" && <P g={G.sphere} m={skinM} p={[0, -0.055, 0.005]} s={[0.158, 0.1, 0.142]} />}
          {a.head === "square" && <P g={G.box} m={skinM} p={[0, -0.03, 0]} s={[0.27, 0.16, 0.25]} />}
          {/* ears */}
          {[-1, 1].map((s) => (
            <P key={s} g={G.sphere} m={skinM} p={[s * HEAD_R * headScale[0] * 0.98, -0.005, 0]} s={[0.025, 0.038, 0.03]} />
          ))}
          {/* nose */}
          <P g={G.sphere} m={mat("skin", darken(skin, 0.94))} p={[0, -0.02, faceZ + 0.005]} s={[0.024, 0.022, 0.024]} />
          <Brows a={a} faceZ={faceZ} />
          <Mouth a={a} faceZ={faceZ} />
          <Extras a={a} faceZ={faceZ} />
          <Hair a={a} hs={headScale} />
          <Hat a={a} top={top} hs={headScale} />
          <Accessory a={a} faceZ={faceZ} hs={headScale} />
          </StaticMerge>
          <Eyes a={a} faceZ={faceZ} eyesRef={eyes} />

          <mesh ref={sweat} geometry={G.sphere} material={mat("shiny", "#9FD3F0")} position={[HEAD_R * 0.85, top * 0.5, faceZ * 0.5]} scale={[0.014, 0.022, 0.014]} visible={false} />
        </group>
      </group>
    </group>
  );
}

function Outfit({ a, width }: { a: Avatar; width: number }) {
  const accent = mat("fabric", a.accentColor);
  const cream = mat("fabric", "#EFE6D2");
  const z = 0.108;
  switch (a.outfit) {
    case "suit":
      return (
        <>
          <P g={G.cone} m={cream} p={[0, 0.3, z - 0.005]} s={[0.07, 0.14, 0.01]} r={[0, 0, Math.PI]} />
          <P g={G.box} m={accent} p={[0, 0.22, z + 0.004]} s={[0.026, 0.11, 0.01]} />
          <P g={G.sphere} m={mat("fabric", darken(a.outfitColor, 0.75))} p={[0, 0.22, z - 0.01]} s={[0.14 * width, 0.1, 0.012]} />
        </>
      );
    case "waistcoat":
      return (
        <>
          <P g={G.cone} m={cream} p={[0, 0.3, z - 0.004]} s={[0.075, 0.16, 0.01]} r={[0, 0, Math.PI]} />
          {[0.24, 0.18, 0.12].map((y) => (
            <P key={y} g={G.lowSphere} m={mat("metal", "#C8A15A")} p={[0, y, z + 0.004]} s={0.008} shadow={false} />
          ))}
        </>
      );
    case "hoodie":
      return (
        <>
          <P g={G.torus} m={mat("fabric", darken(a.outfitColor, 0.85))} p={[0, 0.33, -0.03]} s={[0.12 * width, 0.09, 0.4]} r={[Math.PI / 2, 0, 0]} />
          {[-1, 1].map((s) => (
            <P key={s} g={G.cylinder} m={accent} p={[s * 0.035, 0.24, z + 0.002]} s={[0.005, 0.09, 0.005]} shadow={false} />
          ))}
          <P g={G.box} m={mat("fabric", darken(a.outfitColor, 0.85))} p={[0, 0.07, z - 0.005]} s={[0.15 * width, 0.06, 0.012]} />
        </>
      );
    case "sweater":
      return (
        <>
          <P g={G.cylinder} m={accent} p={[0, 0.19, 0]} s={[0.148 * width, 0.035, 0.113]} />
          <P g={G.torus} m={mat("fabric", darken(a.outfitColor, 0.85))} p={[0, 0.33, 0]} s={[0.07, 0.07, 0.5]} r={[Math.PI / 2, 0, 0]} />
        </>
      );
    case "hawaiian":
      return <P g={G.cone} m={mat("skin", SKIN_TONES[a.skin])} p={[0, 0.31, z - 0.004]} s={[0.05, 0.1, 0.01]} r={[0, 0, Math.PI]} />;
  }
}

function Eyes({ a, faceZ, eyesRef }: { a: Avatar; faceZ: number; eyesRef: React.RefObject<THREE.Group> }) {
  const white = mat("eye", "#F7F3EA");
  const iris = mat("eye", a.eyeColor);
  const dark = mat("eye", "#1E1A1C");
  const lid = mat("skin", darken(SKIN_TONES[a.skin], 0.92));
  const y = 0.022;
  return (
    <group ref={eyesRef} position={[0, y, 0]}>
      <StaticMerge>
      {[-1, 1].map((s) => {
        const x = s * 0.055;
        const z = faceZ - 0.012;
        if (a.eyes === "happy")
          return <P key={s} g={G.torusHalf} m={dark} p={[x, -0.004, z + 0.008]} s={[0.022, 0.022, 0.02]} shadow={false} />;
        const sy = a.eyes === "sharp" ? 0.62 : 1;
        return (
          <group key={s} position={[x, 0, z]} rotation={[0, s * 0.28, a.eyes === "sharp" ? s * -0.18 : 0]}>
            <P g={G.sphere} m={white} s={[0.03, 0.032 * sy, 0.016]} shadow={false} />
            <P g={G.sphere} m={iris} p={[0, -0.002, 0.012]} s={[0.018, 0.019 * sy, 0.008]} shadow={false} />
            <P g={G.lowSphere} m={dark} p={[0, -0.002, 0.017]} s={[0.009, 0.01 * sy, 0.005]} shadow={false} />
            <P g={G.lowSphere} m={white} p={[0.007, 0.007 * sy, 0.02]} s={0.004} shadow={false} />
            {a.eyes === "sleepy" && <P g={G.cap} m={lid} p={[0, -0.002, 0.002]} s={[0.033, 0.034, 0.02]} r={[0.25, 0, 0]} shadow={false} />}
          </group>
        );
      })}
      </StaticMerge>
    </group>
  );
}

function Brows({ a, faceZ }: { a: Avatar; faceZ: number }) {
  const m = mat("hair", a.hairColor === "#E9E2D6" ? "#B8B0A0" : a.hairColor);
  const base = a.brows === "raised" ? 0.08 : 0.066;
  const thick = a.brows === "bold" ? 0.016 : 0.011;
  return (
    <>
      {[-1, 1].map((s) => {
        const rot = a.brows === "angry" ? s * 0.38 : a.brows === "raised" ? s * -0.18 : a.brows === "soft" ? s * -0.08 : 0;
        return <P key={s} g={G.capsule} m={m} p={[s * 0.056, base, faceZ - 0.006]} s={[0.05, thick, thick]} r={[0, s * 0.3, Math.PI / 2 + rot]} shadow={false} />;
      })}
    </>
  );
}

function Mouth({ a, faceZ }: { a: Avatar; faceZ: number }) {
  const dark = mat("eye", "#5A2A2A");
  const y = -0.062;
  const z = faceZ - 0.012;
  switch (a.mouth) {
    case "smile":
      return <P g={G.torusHalf} m={dark} p={[0, y + 0.012, z]} s={[0.034, 0.03, 0.02]} r={[0, 0, Math.PI]} shadow={false} />;
    case "smirk":
      return <P g={G.torusHalf} m={dark} p={[0.012, y + 0.01, z]} s={[0.026, 0.02, 0.02]} r={[0, 0.2, Math.PI + 0.35]} shadow={false} />;
    case "flat":
      return <P g={G.capsule} m={dark} p={[0, y, z + 0.004]} s={[0.012, 0.045, 0.01]} r={[0, 0, Math.PI / 2]} shadow={false} />;
    case "grin":
      return (
        <group position={[0, y + 0.012, z + 0.011]} rotation={[-0.15, 0, 0]}>
          <P g={G.halfDisc} m={mat("eye", "#4A1E1E")} s={[0.042, 0.036, 1]} shadow={false} />
          <P g={G.box} m={mat("eye", "#F7F3EA")} p={[0, -0.006, 0.001]} s={[0.07, 0.012, 0.002]} shadow={false} />
        </group>
      );
  }
}

function Extras({ a, faceZ }: { a: Avatar; faceZ: number }) {
  const hair = mat("hair", a.hairColor);
  switch (a.extras) {
    case "freckles": {
      const m = mat("skin", darken(SKIN_TONES[a.skin], 0.72));
      const dots: V3[] = [];
      for (const s of [-1, 1]) for (let i = 0; i < 4; i++) dots.push([s * (0.05 + (i % 2) * 0.016), -0.018 - Math.floor(i / 2) * 0.012, faceZ - 0.022]);
      return (
        <>
          {dots.map((p, i) => (
            <P key={i} g={G.lowSphere} m={m} p={p} s={0.0045} shadow={false} />
          ))}
        </>
      );
    }
    case "blush":
      return (
        <>
          {[-1, 1].map((s) => (
            <P key={s} g={G.sphere} m={mat("blush", "#E87A7A")} p={[s * 0.075, -0.03, faceZ - 0.035]} s={[0.028, 0.016, 0.02]} shadow={false} />
          ))}
        </>
      );
    case "moustache":
      return (
        <>
          {[-1, 1].map((s) => (
            <P key={s} g={G.capsule} m={hair} p={[s * 0.02, -0.042, faceZ - 0.004]} s={[0.018, 0.042, 0.016]} r={[0, 0, Math.PI / 2 + s * 0.3]} shadow={false} />
          ))}
        </>
      );
    case "beard":
      return <P g={G.sphere} m={hair} p={[0, -0.075, 0.025]} s={[0.13, 0.1, 0.12]} />;
    default:
      return null;
  }
}

function Hair({ a, hs }: { a: Avatar; hs: V3 }) {
  const m = mat("hair", a.hairColor);
  const R = HEAD_R * 1.04;
  const cap = (deep = false) => <P g={deep ? G.capDeep : G.cap} m={m} p={[0, 0.005, -0.006]} s={[R * hs[0], R * hs[1], R * hs[2]]} r={[-0.25, 0, 0]} />;
  switch (a.hair) {
    case "bald":
      return null;
    case "buzz":
      return cap();
    case "side":
      return (
        <>
          {cap(true)}
          <P g={G.sphere} m={m} p={[-0.05, HEAD_R * hs[1] * 0.75, 0.06]} s={[0.1, 0.045, 0.08]} r={[0.2, 0, 0.3]} />
        </>
      );
    case "curly":
      return (
        <>
          {cap()}
          {Array.from({ length: 16 }, (_, i) => {
            const ang = (i / 16) * Math.PI * 2;
            const ring = i % 2 ? 0.6 : 0.85;
            return (
              <P key={i} g={G.lowSphere} m={m} p={[Math.cos(ang) * HEAD_R * ring, HEAD_R * hs[1] * (i % 2 ? 0.9 : 0.62), Math.sin(ang) * HEAD_R * ring - 0.01]} s={0.04} />
            );
          })}
        </>
      );
    case "bun":
      return (
        <>
          {cap(true)}
          <P g={G.sphere} m={m} p={[0, HEAD_R * hs[1] * 1.0, -0.06]} s={0.062} />
        </>
      );
    case "long":
      return (
        <>
          {cap(true)}
          <P g={G.capsule} m={m} p={[0, -0.07, -0.07]} s={[0.29 * hs[0], 0.24, 0.12]} />
        </>
      );
    case "mohawk":
      return (
        <>
          {[0, 1, 2, 3, 4].map((i) => {
            const ang = -0.9 + i * 0.45;
            return (
              <P key={i} g={G.cone} m={m} p={[0, Math.cos(ang) * HEAD_R * hs[1] * 1.02, Math.sin(ang) * HEAD_R * 1.02]} s={[0.025, 0.09, 0.05]} r={[ang, 0, 0]} />
            );
          })}
        </>
      );
    case "afro":
      return <P g={G.sphere} m={m} p={[0, 0.045, -0.035]} s={[HEAD_R * 1.38, HEAD_R * 1.28, HEAD_R * 1.3]} />;
  }
}

function Hat({ a, top, hs }: { a: Avatar; top: number; hs: V3 }) {
  const y = top * 0.82 + (a.hair === "afro" ? 0.07 : a.hair === "curly" ? 0.02 : 0);
  const darkHat = mat("fabric", "#2A2426");
  const accent = mat("fabric", a.accentColor);
  const w = HEAD_R * hs[0];
  switch (a.hat) {
    case "none":
      return null;
    case "fedora":
      return (
        <group position={[0, y, -0.005]} rotation={[-0.12, 0, 0.06]}>
          <P g={G.cylinder} m={darkHat} p={[0, 0.0, 0]} s={[w * 1.65, 0.012, w * 1.55]} />
          <P g={G.cylinder} m={darkHat} p={[0, 0.055, 0]} s={[w * 0.92, 0.11, w * 0.88]} />
          <P g={G.cylinder} m={accent} p={[0, 0.018, 0]} s={[w * 0.94, 0.025, w * 0.9]} />
        </group>
      );
    case "cap":
      return (
        <group position={[0, y - 0.04, 0]} rotation={[-0.15, 0, 0]}>
          <P g={G.cap} m={accent} s={[w * 1.06, HEAD_R * 0.75, HEAD_R * 1.06]} />
          <P g={G.cylinder} m={accent} p={[0, 0.0, w * 1.0]} s={[w * 0.85, 0.01, w * 0.6]} />
        </group>
      );
    case "beanie":
      return (
        <group position={[0, y - 0.045, -0.005]} rotation={[-0.2, 0, 0]}>
          <P g={G.cap} m={accent} s={[w * 1.08, HEAD_R * 0.95, HEAD_R * 1.08]} />
          <P g={G.torus} m={mat("fabric", darken(a.accentColor, 0.8))} p={[0, 0.01, 0]} s={[w * 1.06, w * 1.06, 3]} r={[Math.PI / 2, 0, 0]} />
          <P g={G.sphere} m={mat("fabric", "#EFE6D2")} p={[0, HEAD_R * 0.98, 0]} s={0.035} />
        </group>
      );
    case "cowboy":
      return (
        <group position={[0, y, -0.005]} rotation={[-0.1, 0, 0]}>
          <P g={G.ring} m={mat("fabric", "#8A6A3A")} p={[0, 0.012, 0]} s={[w * 1.55, w * 1.35, 0.25]} r={[Math.PI / 2, 0, 0]} />
          <P g={G.cylinder} m={mat("fabric", "#8A6A3A")} s={[w * 1.5, 0.012, w * 1.3]} />
          <P g={G.sphere} m={mat("fabric", "#8A6A3A")} p={[0, 0.05, 0]} s={[w * 0.9, 0.08, w * 0.85]} />
          <P g={G.cylinder} m={mat("fabric", "#5A3A26")} p={[0, 0.02, 0]} s={[w * 0.92, 0.02, w * 0.87]} />
        </group>
      );
    case "tophat":
      return (
        <group position={[0, y, -0.01]} rotation={[-0.08, 0, -0.05]}>
          <P g={G.cylinder} m={mat("shiny", "#1E1A1C")} s={[w * 1.45, 0.012, w * 1.4]} />
          <P g={G.cylinder} m={mat("shiny", "#1E1A1C")} p={[0, 0.11, 0]} s={[w * 0.85, 0.22, w * 0.85]} />
          <P g={G.cylinder} m={accent} p={[0, 0.03, 0]} s={[w * 0.87, 0.035, w * 0.87]} />
        </group>
      );
    case "visor":
      return (
        <group position={[0, y - 0.05, 0]} rotation={[-0.1, 0, 0]}>
          <P g={G.torus} m={accent} s={[w * 1.02, w * 1.02, 4]} r={[Math.PI / 2, 0, 0]} />
          <P g={G.cylinder} m={mat("shiny", a.accentColor)} p={[0, 0, w * 0.95]} s={[w * 0.8, 0.008, w * 0.55]} r={[0.15, 0, 0]} />
        </group>
      );
  }
}

function Accessory({ a, faceZ, hs }: { a: Avatar; faceZ: number; hs: V3 }) {
  const gold = mat("metal", "#C8A15A");
  switch (a.accessory) {
    case "none":
      return null;
    case "glasses":
      return (
        <group position={[0, 0.022, faceZ + 0.004]}>
          {[-1, 1].map((s) => (
            <P key={s} g={G.torus} m={mat("metal", "#3A2E26")} p={[s * 0.055, 0, 0]} s={[0.033, 0.033, 0.3]} shadow={false} />
          ))}
          <P g={G.cylinder} m={mat("metal", "#3A2E26")} s={[0.003, 0.04, 0.003]} r={[0, 0, Math.PI / 2]} shadow={false} />
        </group>
      );
    case "sunglasses":
      return (
        <group position={[0, 0.022, faceZ + 0.004]}>
          {[-1, 1].map((s) => (
            <P key={s} g={G.sphere} m={mat("glass", "#141214")} p={[s * 0.055, 0, 0]} s={[0.036, 0.028, 0.01]} shadow={false} />
          ))}
          <P g={G.cylinder} m={mat("metal", "#141214")} s={[0.004, 0.04, 0.004]} r={[0, 0, Math.PI / 2]} shadow={false} />
        </group>
      );
    case "earrings":
      return (
        <>
          {[-1, 1].map((s) => (
            <P key={s} g={G.sphere} m={gold} p={[s * HEAD_R * hs[0] * 0.98, -0.045, 0.005]} s={0.012} shadow={false} />
          ))}
        </>
      );
    case "bowtie":
      return (
        <group position={[0, -0.18, 0.1]} rotation={[-0.2, 0, 0]}>
          {[-1, 1].map((s) => (
            <P key={s} g={G.cone} m={mat("fabric", a.accentColor)} p={[s * 0.024, 0, 0]} s={[0.02, 0.05, 0.012]} r={[0, 0, s * (Math.PI / 2)]} />
          ))}
          <P g={G.sphere} m={mat("fabric", darken(a.accentColor, 0.8))} s={0.012} />
        </group>
      );
    case "necklace":
      return <P g={G.torus} m={gold} p={[0, -0.165, 0.035]} s={[0.075, 0.075, 0.6]} r={[Math.PI / 2 - 0.35, 0, 0]} shadow={false} />;
  }
}
