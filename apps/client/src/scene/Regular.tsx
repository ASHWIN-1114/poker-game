// A modelled, rigged character (plan 1.6 slice; becomes the cast in 4.5): one skinned glTF from
// `npm run asset` with shared seated clips (idle, talk, bet, fold). It sits itself: after the first
// idle frame it measures where its hips landed and moves so the pelvis is on the chair seat, so
// characters of any build line up with the same chair. Plays idle and, now and then, an action.
// A failed load shows a seated placeholder silhouette (art-direction rule 6).
import { Component, Suspense, useEffect, useMemo, useRef, type ReactNode } from "react";
import { useFrame } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import * as THREE from "three";
import { clone as cloneSkinned } from "three/addons/utils/SkeletonUtils.js";

type Props = {
  name: string;
  /** Where the hips should sit (world), and the yaw that faces the table. */
  hip: THREE.Vector3;
  yaw: number;
  /** Seconds between actions (bet, fold, talk), and a phase so neighbours don't move together. */
  every?: number;
  phase?: number;
};

const ACTIONS = ["bet", "talk", "fold", "talk"];
const silhouetteMat = new THREE.MeshStandardMaterial({ color: "#3A2A24", roughness: 0.9 });

function Silhouette({ hip, yaw }: Pick<Props, "hip" | "yaw">) {
  return (
    <group position={hip} rotation={[0, yaw, 0]}>
      <mesh position={[0, 0.32, 0]} material={silhouetteMat}>
        <capsuleGeometry args={[0.17, 0.42, 6, 12]} />
      </mesh>
      <mesh position={[0, 0.78, 0.02]} material={silhouetteMat}>
        <sphereGeometry args={[0.12, 16, 12]} />
      </mesh>
    </group>
  );
}

class Guard extends Component<{ fallback: ReactNode; name: string; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(e: unknown) {
    console.warn(`character "${this.props.name}" failed to load; showing a silhouette`, e);
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

function Model({ name, hip, yaw, every = 7, phase = 0 }: Props) {
  const { scene, animations } = useGLTF(`/assets/models/${name}.glb`, false, true);
  const root = useMemo(() => {
    const c = cloneSkinned(scene);
    c.traverse((o) => {
      const m = o as THREE.SkinnedMesh;
      if (m.isMesh) {
        m.castShadow = true;
        m.receiveShadow = true;
        m.frustumCulled = false; // bounds come from the standing bind pose, not the seated one
      }
    });
    return c;
  }, [scene]);
  const mixer = useMemo(() => new THREE.AnimationMixer(root), [root]);
  const actions = useMemo(() => Object.fromEntries(animations.map((clip) => [clip.name, mixer.clipAction(clip)])), [animations, mixer]);
  const holder = useRef<THREE.Group>(null!);
  const placed = useRef(false);
  const clock = useRef({ next: every * 0.5 + phase, i: Math.floor(phase) % ACTIONS.length, current: "idle" });

  useEffect(() => {
    const idle = actions.idle;
    idle?.play();
    const onEnd = (e: { action: THREE.AnimationAction }) => {
      if (e.action === idle) return;
      e.action.fadeOut(0.35);
      idle?.reset().fadeIn(0.35).play();
      clock.current.current = "idle";
    };
    mixer.addEventListener("finished", onEnd);
    return () => {
      mixer.removeEventListener("finished", onEnd);
      mixer.stopAllAction();
    };
  }, [actions, mixer]);

  const pelvis = useMemo(() => {
    let p: THREE.Object3D | null = null;
    root.traverse((o) => {
      if (!p && /pelvis/i.test(o.name)) p = o;
    });
    return p as THREE.Object3D | null;
  }, [root]);
  const tmp = useMemo(() => new THREE.Vector3(), []);

  useFrame((_, dt) => {
    mixer.update(Math.min(dt, 0.1));
    if (!placed.current && pelvis) {
      // Seat it: move the model so its seated pelvis lands on the hip point.
      root.updateMatrixWorld(true);
      pelvis.getWorldPosition(tmp);
      holder.current.worldToLocal(tmp);
      root.position.sub(tmp);
      placed.current = true;
    }
    const c = clock.current;
    c.next -= dt;
    if (c.next <= 0 && c.current === "idle") {
      const name = ACTIONS[c.i++ % ACTIONS.length];
      const a = actions[name];
      if (a) {
        a.reset();
        a.setLoop(name === "talk" ? THREE.LoopRepeat : THREE.LoopOnce, name === "talk" ? 2 : 1);
        a.clampWhenFinished = true;
        actions.idle?.fadeOut(0.3);
        a.fadeIn(0.3).play();
        c.current = name;
      }
      c.next = every;
    }
  });

  return (
    <group ref={holder} position={hip} rotation={[0, yaw, 0]}>
      <primitive object={root} />
    </group>
  );
}

export function Regular(props: Props) {
  const fallback = <Silhouette hip={props.hip} yaw={props.yaw} />;
  return (
    <Guard fallback={fallback} name={props.name}>
      <Suspense fallback={fallback}>
        <Model {...props} />
      </Suspense>
    </Guard>
  );
}
