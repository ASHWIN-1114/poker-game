// The table mascot (art direction v4 §6): one shared bean from `npm run asset -- mascot`, made each
// player's own at runtime.
//   - colour: every mesh has a `_mask` attribute (x = body, y = accent) over its literal vertex
//     colour; one soft-vinyl material per mascot mixes the player's two colours in.
//   - parts: the chosen hat, outfit and accessory are shown by name and merged with the body into
//     one skinned mesh (one draw call; the face keeps its own because of its shape keys).
//   - motion: keyed clips with eased cross-fades, plus springs (mascotMotion.ts): squash on every
//     contact, a head that lags the body, a hat that wobbles after the head, a look toward the action.
//   - face: shape keys; it blinks on its own and wears an expression for each clip.
// A failed load shows a soft placeholder bean (art-direction rule 6).
import { Component, Suspense, useEffect, useMemo, useRef, type ReactNode } from "react";
import { useFrame } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import * as THREE from "three";
import { clone as cloneSkinned } from "three/addons/utils/SkeletonUtils.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { blendWeight, contactsCrossed, kick, mascotSprings, squashScale, updateSprings } from "../../anim/mascotMotion";

export const MASCOT_HATS = ["none", "tophat", "fedora", "cowboy", "cap", "beanie", "crown", "visor"] as const;
export const MASCOT_OUTFITS = ["none", "vest", "hoodie", "cardigan", "hawaiian"] as const;
export const MASCOT_ACCESSORIES = ["none", "bowtie", "sunglasses", "glasses", "chain", "headband"] as const;
export const MASCOT_SHAPES = { bean: [1, 1, 1], tall: [0.93, 1.1, 0.93], round: [1.12, 0.93, 1.12], short: [1.05, 0.87, 1.05] } as const;

export interface MascotLook {
  body: string;
  accent: string;
  shape: keyof typeof MASCOT_SHAPES;
  hat: (typeof MASCOT_HATS)[number];
  outfit: (typeof MASCOT_OUTFITS)[number];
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
  /** World point to glance at (the acting seat); null looks ahead. */
  lookAt?: THREE.Vector3 | null;
};

/** Face for each clip: shape-key weights (the mouth's default is a smile). */
const FACES: Record<string, Record<string, number>> = {
  idle: {},
  talk: { grin: 0.5, brow_raised: 0.4 },
  nod: { grin: 0.4, brow_raised: 0.3 },
  no: { flat: 0.8, brow_angry: 0.3 },
  check: { flat: 0.4, brow_raised: 0.3 },
  bet: { smirk: 1, brow_angry: 0.8, squint: 0.4 },
  raise: { smirk: 1, brow_angry: 1, squint: 0.6 },
  all_in: { open: 0.9, brow_angry: 0.7, wide: 0.8 },
  fold: { flat: 1, brow_sad: 0.6 },
  win: { grin: 1, brow_raised: 1, wide: 0.5 },
  lose: { frown: 1, brow_sad: 1 },
  think: { flat: 0.6, squint: 0.5, brow_raised: 0.5 },
  away: { flat: 1, blink: 0.85 },
};
const KEYS = ["blink", "squint", "wide", "brow_angry", "brow_raised", "brow_sad", "grin", "open", "frown", "smirk", "flat"];
/** One-shot clips that should loop a few times instead. */
const LOOPS: Record<string, number> = { talk: 2, think: 1, away: 2, idle: Infinity };
const FADE = 0.28;

/** The soft-vinyl finish: physical material + body/accent tint by mask + a faint teal rim. */
function vinyl(body: string, accent: string): THREE.MeshPhysicalMaterial {
  const m = new THREE.MeshPhysicalMaterial({
    name: "MascotVinyl",
    color: "#ffffff",
    vertexColors: true,
    roughness: 0.5,
    clearcoat: 0.25,
    clearcoatRoughness: 0.45,
    sheen: 0.35,
    sheenRoughness: 0.6,
    sheenColor: new THREE.Color("#ffe6c8"),
  });
  const uniforms = {
    uBody: { value: new THREE.Color(body) },
    uAccent: { value: new THREE.Color(accent) },
    uRim: { value: new THREE.Color("#5fd6ea") },
  };
  m.userData.uniforms = uniforms;
  m.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nattribute vec2 _mask;\nvarying vec2 vMask;")
      .replace("#include <color_vertex>", "#include <color_vertex>\nvMask = _mask;");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform vec3 uBody;\nuniform vec3 uAccent;\nuniform vec3 uRim;\nvarying vec2 vMask;")
      .replace("#include <color_fragment>", "diffuseColor.rgb *= mix(mix(vColor.rgb, uBody, vMask.x), uAccent, vMask.y);")
      .replace(
        "#include <opaque_fragment>",
        "float rimF = pow(1.0 - saturate(dot(normal, normalize(vViewPosition))), 3.0);\noutgoingLight += uRim * rimF * 0.22;\n#include <opaque_fragment>",
      );
  };
  m.customProgramCacheKey = () => "mascot-vinyl-1";
  return m;
}

const placeholderMat = new THREE.MeshStandardMaterial({ color: "#8A7AA8", roughness: 0.7 });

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

const wanted = (name: string, look: MascotLook) =>
  name === "Body" ||
  name === "Face" ||
  name === `hat_${look.hat}` ||
  name === `out_${look.outfit}` ||
  name === `acc_${look.accessory}`;

// scratch objects (no per-frame allocation)
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _up = new THREE.Vector3();
const _v = new THREE.Vector3();
const _m = new THREE.Matrix4();

function Model({ look, seat, yaw, size = 1, actions: cycle = ["bet", "talk", "fold", "win", "talk", "lose"], every = 6, phase = 0, lookAt = null }: Props) {
  const { scene, animations } = useGLTF("/assets/models/mascot.glb", false, true);
  const { root, faces, material, merged, bones } = useMemo(() => {
    const c = cloneSkinned(scene);
    const material = vinyl(look.body, look.accent);
    const faces: THREE.SkinnedMesh[] = [];
    const parts: THREE.SkinnedMesh[] = [];
    c.traverse((o) => {
      const m = o as THREE.SkinnedMesh;
      if (!m.isMesh) return;
      m.frustumCulled = false; // bounds come from the bind pose, not the animated one
      m.visible = wanted(m.name, look);
      if (!m.visible) return;
      m.material = material;
      if (m.morphTargetDictionary) faces.push(m);
      else parts.push(m);
    });
    // Merge body + outfit + hat + accessory into one skinned mesh when they share a binding.
    let merged: THREE.SkinnedMesh | null = null;
    const first = parts[0];
    if (first && parts.length > 1 && parts.every((p) => p.skeleton === first.skeleton && p.bindMatrix.equals(first.bindMatrix))) {
      const geo = mergeGeometries(parts.map((p) => p.geometry));
      if (geo) {
        merged = new THREE.SkinnedMesh(geo, material);
        merged.name = "MascotMerged";
        merged.frustumCulled = false;
        merged.castShadow = true;
        first.parent!.add(merged);
        merged.bind(first.skeleton, first.bindMatrix);
        for (const p of parts) p.visible = false;
      }
    }
    if (!merged) for (const p of parts) p.castShadow = p.name === "Body";
    const bone = (n: string) => c.getObjectByName(n) as THREE.Bone | undefined;
    return { root: c, faces, material, merged, bones: { head: bone("head"), hat: bone("hat"), spine: bone("spine"), hips: bone("hips") } };
  }, [scene, look]);
  useEffect(
    () => () => {
      material.dispose();
      merged?.geometry.dispose();
    },
    [material, merged],
  );

  const mixer = useMemo(() => new THREE.AnimationMixer(root), [root]);
  const clips = useMemo(() => Object.fromEntries(animations.map((clip) => [clip.name, mixer.clipAction(clip)])), [animations, mixer]);
  const body = useRef<THREE.Group>(null);
  const springs = useMemo(() => mascotSprings(), []);
  const s = useRef({
    next: every * 0.4 + phase,
    i: Math.floor(phase) % Math.max(1, cycle.length),
    current: "idle",
    from: null as THREE.AnimationAction | null,
    fadeT: FADE,
    lastTime: 0,
    blinkIn: 1.5 + phase,
    blink: 0,
    prevUp: new THREE.Vector3(0, 1, 0),
    hasUp: false,
  });
  const weights = useRef<Record<string, number>>(Object.fromEntries(KEYS.map((k) => [k, 0])));

  const play = (name: string) => {
    const st = s.current;
    const a = clips[name];
    if (!a) return;
    const prev = clips[st.current];
    a.reset();
    const loops = LOOPS[name] ?? 1;
    a.setLoop(loops === 1 ? THREE.LoopOnce : THREE.LoopRepeat, loops);
    a.clampWhenFinished = true;
    a.setEffectiveWeight(0);
    a.play();
    st.from = prev && prev !== a ? prev : null;
    st.fadeT = 0;
    st.current = name;
    st.lastTime = 0;
    if (name !== "idle") kick(springs, 0.6); // a small stretch as the action starts
  };

  useEffect(() => {
    const idle = clips.idle;
    if (idle) {
      idle.setLoop(THREE.LoopRepeat, Infinity);
      idle.time = (phase * 1.7) % idle.getClip().duration;
      idle.play();
    }
    const onEnd = (e: { action: THREE.AnimationAction }) => {
      if (e.action === idle) return;
      play("idle");
    };
    mixer.addEventListener("finished", onEnd);
    return () => {
      mixer.removeEventListener("finished", onEnd);
      mixer.stopAllAction();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clips, mixer]);

  useFrame((_, raw) => {
    const dt = Math.min(raw, 0.1);
    const st = s.current;
    // eased cross-fade between the previous clip and the current one
    st.fadeT += dt;
    const cur = clips[st.current];
    const w = blendWeight(st.fadeT, FADE);
    cur?.setEffectiveWeight(w);
    if (st.from) {
      st.from.setEffectiveWeight(1 - w);
      if (w >= 1) {
        st.from.stop();
        st.from = null;
      }
    }
    mixer.update(dt);
    // contacts in the clip kick the squash
    if (cur) {
      const t = cur.time;
      const n = contactsCrossed(st.current, st.lastTime, t);
      if (n) kick(springs, -1.6 * n);
      st.lastTime = t;
    }
    st.next -= dt;
    if (st.next <= 0 && st.current === "idle" && cycle.length) {
      play(cycle[st.i++ % cycle.length]);
      st.next = every;
    }

    // secondary motion: how fast the upper body swings (spine's up vector, in the mascot's axes)
    let vx = 0;
    let vz = 0;
    if (bones.spine && body.current) {
      bones.spine.updateWorldMatrix(true, false);
      _up.set(0, 1, 0).applyQuaternion(bones.spine.getWorldQuaternion(_q));
      _m.copy(body.current.matrixWorld).invert();
      _up.transformDirection(_m);
      if (st.hasUp && dt > 0) {
        vx = (_up.x - st.prevUp.x) / dt;
        vz = (_up.z - st.prevUp.z) / dt;
      }
      st.prevUp.copy(_up);
      st.hasUp = true;
    }
    let lookYaw = 0;
    if (lookAt && body.current) {
      _v.copy(lookAt);
      body.current.worldToLocal(_v);
      lookYaw = Math.atan2(_v.x, _v.z);
    }
    updateSprings(springs, dt, vx, vz, lookYaw);
    if (bones.head) {
      _e.set(springs.headX.x, springs.look.x, springs.headZ.x);
      bones.head.quaternion.multiply(_q.setFromEuler(_e));
    }
    if (bones.hat) {
      _e.set(springs.hatX.x, 0, springs.hatZ.x);
      bones.hat.quaternion.multiply(_q.setFromEuler(_e));
    }
    if (body.current) {
      const { xz, y } = squashScale(1 + springs.squash.x * 0.12);
      body.current.scale.set(xz, y, xz);
    }

    // face: blink every 2-5 s, ease toward the clip's expression, chatter while talking
    st.blinkIn -= dt;
    if (st.blinkIn <= 0) {
      st.blink = 0.16;
      st.blinkIn = 2 + Math.random() * 3;
    }
    st.blink = Math.max(0, st.blink - dt);
    const target = FACES[st.current] ?? {};
    const fw = weights.current;
    const ease = 1 - Math.exp(-dt * 10);
    for (const k of KEYS) {
      const goal = target[k] ?? 0;
      fw[k] += (goal - fw[k]) * ease;
    }
    if (st.blink > 0) fw.blink = Math.max(fw.blink, 1 - Math.abs(st.blink - 0.08) / 0.08);
    if (st.current === "talk") fw.open = 0.45 + 0.45 * Math.sin(performance.now() / 85);
    for (const m of faces) {
      const dict = m.morphTargetDictionary!;
      const inf = m.morphTargetInfluences!;
      for (const k in dict) inf[dict[k]] = fw[k] ?? 0;
    }
  });

  const [sx, sy, sz] = MASCOT_SHAPES[look.shape];
  return (
    <group position={seat} rotation={[0, yaw, 0]}>
      <group ref={body}>
        <primitive object={root} scale={[sx * size, sy * size, sz * size]} />
      </group>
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
