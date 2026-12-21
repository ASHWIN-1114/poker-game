// The table mascot (art direction v3 §6): one shared body from `npm run asset -- mascot`, made
// each player's own at runtime. Body and accent colours tint cloned materials, the shape scales the
// whole figure, the hat and accessory are meshes in the file shown by name, and the face is shape
// keys: it blinks on its own and wears an expression for each clip (a smirk on a bet, a grin on a
// win). Sits on a casino stool. A failed load shows a soft placeholder bean (art-direction rule 6).
import { Component, Suspense, useEffect, useMemo, useRef, type ReactNode } from "react";
import { useFrame } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import * as THREE from "three";
import { clone as cloneSkinned } from "three/addons/utils/SkeletonUtils.js";

export const MASCOT_HATS = ["none", "tophat", "fedora", "cowboy", "cap", "beanie", "crown", "visor"] as const;
export const MASCOT_ACCESSORIES = ["none", "bowtie", "sunglasses", "glasses", "chain"] as const;
export const MASCOT_SHAPES = { bean: [1, 1, 1], tall: [0.92, 1.12, 0.92], round: [1.13, 0.92, 1.13], short: [1.04, 0.86, 1.04] } as const;

export interface MascotLook {
  body: string;
  accent: string;
  shape: keyof typeof MASCOT_SHAPES;
  hat: (typeof MASCOT_HATS)[number];
  accessory: (typeof MASCOT_ACCESSORIES)[number];
}

type Props = {
  look: MascotLook;
  /** Where the bottom of the mascot sits (world) and the yaw that faces the table. */
  seat: THREE.Vector3;
  yaw: number;
  /** Overall size: 1 = the 0.86 m model. */
  size?: number;
  /** Clips to cycle through (besides idle), seconds between them, and a phase for neighbours. */
  actions?: string[];
  every?: number;
  phase?: number;
};

/** Face for each clip: shape-key weights (the mouth's default is a smile). */
const FACES: Record<string, Record<string, number>> = {
  idle: {},
  talk: { grin: 0.55, brow_raised: 0.4 },
  bet: { smirk: 1, brow_angry: 0.8 },
  fold: { flat: 1, brow_sad: 0.6 },
  win: { grin: 1, brow_raised: 1 },
  lose: { frown: 1, brow_sad: 1 },
};
const KEYS = ["blink", "brow_angry", "brow_raised", "brow_sad", "grin", "open", "frown", "smirk", "flat"];

const placeholderMat = new THREE.MeshStandardMaterial({ color: "#8A6A78", roughness: 0.7 });

function Placeholder({ seat, yaw, size = 1 }: Pick<Props, "seat" | "yaw" | "size">) {
  return (
    <group position={seat} rotation={[0, yaw, 0]} scale={size}>
      <mesh position={[0, 0.43, 0]} material={placeholderMat} scale={[1, 1.5, 0.92]}>
        <sphereGeometry args={[0.28, 20, 14]} />
      </mesh>
    </group>
  );
}

class Guard extends Component<{ fallback: ReactNode; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(e: unknown) {
    console.warn("mascot failed to load; showing a placeholder", e);
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

function Model({ look, seat, yaw, size = 1, actions: cycle = ["bet", "talk", "fold", "win", "talk", "lose"], every = 6, phase = 0 }: Props) {
  const { scene, animations } = useGLTF("/assets/models/mascot.glb", false, true);
  const { root, faces, owned } = useMemo(() => {
    const c = cloneSkinned(scene);
    const faces: THREE.Mesh[] = [];
    const owned: THREE.Material[] = [];
    c.traverse((o) => {
      const m = o as THREE.SkinnedMesh;
      if (!m.isMesh) return;
      m.castShadow = m.name === "Body"; // one shadow draw per mascot
      m.frustumCulled = false; // bounds come from the bind pose, not the animated one
      const n = m.name;
      if (n.startsWith("hat_")) m.visible = n.startsWith(`hat_${look.hat}`);
      else if (n.startsWith("acc_")) m.visible = n.startsWith(`acc_${look.accessory}`);
      const mat = m.material as THREE.MeshStandardMaterial;
      if (mat.name === "Body" || mat.name === "Accent") {
        // A soft toy-plastic finish: a light clear coat over the player's colour.
        const p = new THREE.MeshPhysicalMaterial({ name: mat.name, color: mat.name === "Body" ? look.body : look.accent, roughness: 0.42, clearcoat: 0.45, clearcoatRoughness: 0.35 });
        m.material = p;
        owned.push(p);
      }
      if (m.morphTargetDictionary) faces.push(m);
    });
    return { root: c, faces, owned };
  }, [scene, look]);
  useEffect(() => () => owned.forEach((m) => m.dispose()), [owned]);

  const mixer = useMemo(() => new THREE.AnimationMixer(root), [root]);
  const clips = useMemo(() => Object.fromEntries(animations.map((clip) => [clip.name, mixer.clipAction(clip)])), [animations, mixer]);
  const state = useRef({ next: every * 0.4 + phase, i: Math.floor(phase) % cycle.length, current: "idle", blinkIn: 1.5 + phase, blink: 0 });
  const weights = useRef<Record<string, number>>(Object.fromEntries(KEYS.map((k) => [k, 0])));

  useEffect(() => {
    const idle = clips.idle;
    idle?.play();
    const onEnd = (e: { action: THREE.AnimationAction }) => {
      if (e.action === idle) return;
      e.action.fadeOut(0.3);
      idle?.reset().fadeIn(0.3).play();
      state.current.current = "idle";
    };
    mixer.addEventListener("finished", onEnd);
    return () => {
      mixer.removeEventListener("finished", onEnd);
      mixer.stopAllAction();
    };
  }, [clips, mixer]);

  useFrame((_, raw) => {
    const dt = Math.min(raw, 0.1);
    mixer.update(dt);
    const s = state.current;
    s.next -= dt;
    if (s.next <= 0 && s.current === "idle") {
      const name = cycle[s.i++ % cycle.length];
      const a = clips[name];
      if (a) {
        a.reset();
        a.setLoop(name === "talk" ? THREE.LoopRepeat : THREE.LoopOnce, name === "talk" ? 2 : 1);
        a.clampWhenFinished = true;
        clips.idle?.fadeOut(0.25);
        a.fadeIn(0.25).play();
        s.current = name;
      }
      s.next = every;
    }
    // Blink every 2-5 s (a quick close and open), and ease the face toward the clip's expression.
    s.blinkIn -= dt;
    if (s.blinkIn <= 0) {
      s.blink = 0.16;
      s.blinkIn = 2 + Math.random() * 3;
    }
    s.blink = Math.max(0, s.blink - dt);
    const target = FACES[s.current] ?? {};
    const w = weights.current;
    const ease = 1 - Math.exp(-dt * 10);
    for (const k of KEYS) {
      const goal = k === "blink" ? (s.blink > 0 ? 1 - Math.abs(s.blink - 0.08) / 0.08 : 0) : (target[k] ?? 0);
      w[k] = k === "blink" ? goal : w[k] + (goal - w[k]) * ease;
    }
    if (s.current === "talk") w.open = 0.5 + 0.5 * Math.sin(performance.now() / 90); // chatter
    for (const m of faces) {
      const dict = m.morphTargetDictionary!;
      const inf = m.morphTargetInfluences!;
      for (const k in dict) inf[dict[k]] = w[k] ?? 0;
    }
  });

  const [sx, sy, sz] = MASCOT_SHAPES[look.shape];
  return (
    <group position={seat} rotation={[0, yaw, 0]}>
      <primitive object={root} scale={[sx * size, sy * size, sz * size]} />
    </group>
  );
}

export function Mascot(props: Props) {
  const fallback = <Placeholder seat={props.seat} yaw={props.yaw} size={props.size} />;
  return (
    <Guard fallback={fallback}>
      <Suspense fallback={fallback}>
        <Model {...props} />
      </Suspense>
    </Guard>
  );
}
