// No room (art-direction §4): a dark screen gradient, a soft shadow pool under the table, a cone of
// warm light from the key spot with dust motes drifting in it, and blob shadows under chip piles.
// One draw each (5 in all); motes move in their vertex shader, so useFrame only sets a time uniform.
import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import type { SeatSpot } from "../../layout/layout";
import { useStage } from "../../state/stage";
import { PALETTE } from "../theme";
import { BLOB_CAP, blobSpots, CONE, MOTES, seedMotes } from "./backdropMath";

const color = (hex: string) => new THREE.Color(hex);

/** Full-screen radial gradient behind everything (drawn first, never depth-tested). */
function Gradient() {
  const size = useThree((s) => s.size);
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        depthTest: false,
        depthWrite: false,
        uniforms: { uAspect: { value: 1 }, uCentre: { value: color(PALETTE.voidWarm) }, uEdge: { value: color(PALETTE.void) } },
        vertexShader: /* glsl */ `
          varying vec2 vUv;
          void main() { vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 1.0, 1.0); }`,
        fragmentShader: /* glsl */ `
          uniform float uAspect; uniform vec3 uCentre; uniform vec3 uEdge; varying vec2 vUv;
          void main() {
            vec2 p = (vUv - vec2(0.5, 0.64)) * vec2(uAspect, 1.0);
            float k = smoothstep(0.05, 1.05, length(p));
            // Dither so the dark gradient never bands.
            float n = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5;
            gl_FragColor = vec4(mix(uCentre, uEdge, k) + n * 0.004, 1.0);
          }`,
      }),
    [],
  );
  const geometry = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
    return g;
  }, []);
  useEffect(() => {
    material.uniforms.uAspect.value = size.width / Math.max(1, size.height);
  }, [material, size]);
  return <mesh geometry={geometry} material={material} renderOrder={-1000} frustumCulled={false} />;
}

/** Soft dark pool on the (invisible) floor under the table, fading into the gradient. */
function ShadowPool() {
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        uniforms: { uColor: { value: color(PALETTE.shade) } },
        vertexShader: /* glsl */ `
          varying vec2 vP;
          void main() { vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
        fragmentShader: /* glsl */ `
          uniform vec3 uColor; varying vec2 vP;
          void main() {
            float d = length(vP * vec2(0.62, 1.0));
            gl_FragColor = vec4(uColor, 0.9 * (1.0 - smoothstep(0.5, 2.1, d)));
          }`,
      }),
    [],
  );
  return (
    <mesh position={[0, -0.755, 0]} rotation-x={-Math.PI / 2} material={material} renderOrder={-10}>
      <planeGeometry args={[8, 6]} />
    </mesh>
  );
}

/** Additive cone of warm light from the key spot, brightest face-on, gone before it reaches the felt. */
function LightCone() {
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        uniforms: { uColor: { value: color(PALETTE.keyLight) }, uStrength: { value: 0.055 } },
        vertexShader: /* glsl */ `
          varying float vH; varying float vFacing;
          void main() {
            vH = uv.y;
            vec4 mv = modelViewMatrix * vec4(position, 1.0);
            vFacing = abs(dot(normalize(normalMatrix * normal), normalize(-mv.xyz)));
            gl_Position = projectionMatrix * mv;
          }`,
        fragmentShader: /* glsl */ `
          uniform vec3 uColor; uniform float uStrength; varying float vH; varying float vFacing;
          void main() {
            float a = uStrength * vFacing * vFacing * smoothstep(0.08, 0.55, vH) * (0.5 + 0.5 * vH);
            gl_FragColor = vec4(uColor * a, 1.0);
          }`,
      }),
    [],
  );
  const h = CONE.top - CONE.bottom;
  return (
    <mesh position={[0, CONE.bottom + h / 2, 0]} material={material} renderOrder={10}>
      <cylinderGeometry args={[CONE.rTop, CONE.rBottom, h, 48, 1, true]} />
    </mesh>
  );
}

/** Slow dust motes inside the cone: one Points draw, moved entirely in the vertex shader. */
function DustMotes() {
  const dpr = useThree((s) => s.viewport.dpr);
  const geometry = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(new Float32Array(MOTES.count * 3), 3));
    g.setAttribute("aSeed", new THREE.Float32BufferAttribute(seedMotes(), 4));
    return g;
  }, []);
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: {
          uTime: { value: 0 },
          uDpr: { value: 1 },
          uColor: { value: color(PALETTE.keyLight) },
          uCone: { value: new THREE.Vector4(CONE.top, CONE.bottom, CONE.rTop, CONE.rBottom) },
          uSpan: { value: new THREE.Vector2(MOTES.low, MOTES.high) },
        },
        // Same formula as motePosition() in backdropMath.ts.
        vertexShader: /* glsl */ `
          attribute vec4 aSeed;
          uniform float uTime; uniform float uDpr; uniform vec4 uCone; uniform vec2 uSpan;
          varying float vAlpha;
          void main() {
            float span = uSpan.y - uSpan.x;
            float rel = mod(aSeed.z - uSpan.x - uTime * 0.035, span);
            float y = uSpan.x + rel;
            float a = aSeed.x + sin(uTime * 0.13 + aSeed.w) * 0.35;
            float k = clamp((uCone.x - y) / (uCone.x - uCone.y), 0.0, 1.0);
            float r = (uCone.z + (uCone.w - uCone.z) * k) * aSeed.y;
            vec4 mv = modelViewMatrix * vec4(cos(a) * r, y, sin(a) * r, 1.0);
            gl_Position = projectionMatrix * mv;
            gl_PointSize = 0.022 * uDpr * 600.0 / -mv.z;
            float tw = sin(uTime * 0.7 + aSeed.w);
            vAlpha = (0.35 + 0.65 * tw * tw) * smoothstep(0.0, 0.2, rel) * smoothstep(span, span - 0.2, rel);
          }`,
        fragmentShader: /* glsl */ `
          uniform vec3 uColor; varying float vAlpha;
          void main() {
            float d = length(gl_PointCoord - 0.5);
            gl_FragColor = vec4(uColor * 0.55 * vAlpha * smoothstep(0.5, 0.0, d), 1.0);
          }`,
      }),
    [],
  );
  useEffect(() => {
    material.uniforms.uDpr.value = dpr;
  }, [material, dpr]);
  useFrame(({ clock }) => {
    material.uniforms.uTime.value = clock.elapsedTime;
  });
  return <points geometry={geometry} material={material} frustumCulled={false} renderOrder={11} />;
}

/** A 64 px radial falloff used as the blob shadows' alpha map (built in code, no file). */
function blobTexture() {
  const n = 64;
  const data = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const d = Math.hypot((x + 0.5) / n - 0.5, (y + 0.5) / n - 0.5) * 2;
      const v = Math.round(255 * Math.pow(Math.max(0, 1 - d), 1.6));
      data.set([v, v, v, 255], (y * n + x) * 4);
    }
  const t = new THREE.DataTexture(data, n, n);
  t.magFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  return t;
}

/** Instanced soft blobs under every stack, bet and the pot: cheap contact shadow, one draw. */
export function BlobShadows({ spots }: { spots: SeatSpot[] }) {
  const mesh = useRef<THREE.InstancedMesh>(null!);
  const geometry = useMemo(() => new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), []);
  const material = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        color: PALETTE.shade,
        alphaMap: blobTexture(),
        transparent: true,
        opacity: 0.6,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      }),
    [],
  );
  useEffect(() => () => material.alphaMap?.dispose(), [material]);
  useEffect(() => {
    const o = new THREE.Object3D();
    const place = () => {
      const st = useStage.getState();
      const blobs = blobSpots(st.seats, st.pot, spots);
      blobs.forEach((b, i) => {
        o.position.set(b.pos.x, 0.0015, b.pos.z);
        o.rotation.set(0, b.yaw, 0);
        o.scale.set(b.sx, 1, b.sz);
        o.updateMatrix();
        mesh.current.setMatrixAt(i, o.matrix);
      });
      mesh.current.count = blobs.length;
      mesh.current.instanceMatrix.needsUpdate = true;
    };
    place();
    return useStage.subscribe((st, prev) => {
      if (st.seats !== prev.seats || st.pot !== prev.pot) place();
    });
  }, [spots]);
  return <instancedMesh ref={mesh} args={[geometry, material, BLOB_CAP]} frustumCulled={false} renderOrder={1} />;
}

export function Backdrop() {
  return (
    <>
      <Gradient />
      <ShadowPool />
      <LightCone />
      <DustMotes />
    </>
  );
}
