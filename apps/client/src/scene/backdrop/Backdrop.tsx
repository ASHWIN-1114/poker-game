// No room (art-direction §4): a dark screen gradient, a carpet fading into it with the table's shadow, a cone of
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

/** Cells per side of the carpet's repeating tile, and carpet cells per world unit. */
const TILE = 4;
const CELLS = 2.3;

/**
 * The carpet's pattern, drawn once on the GPU into a small repeating texture (working the suits out per pixel
 * every frame cost 9 ms on a laptop): red = which of the two diamond colours, green = how much brass.
 */
function bakeCarpet(gl: THREE.WebGLRenderer) {
  const target = new THREE.WebGLRenderTarget(1024, 1024, {
    wrapS: THREE.RepeatWrapping,
    wrapT: THREE.RepeatWrapping,
    generateMipmaps: true,
    minFilter: THREE.LinearMipmapLinearFilter,
    anisotropy: 8,
    depthBuffer: false,
  });
  const material = new THREE.ShaderMaterial({
    depthTest: false,
    vertexShader: /* glsl */ `
      varying vec2 vQ;
      void main() { vQ = uv * ${TILE.toFixed(1)}; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
    fragmentShader: /* glsl */ `
      varying vec2 vQ;
      // Signed distances of the four suits, about one unit tall.
      float heart(vec2 p) {
        p.x = abs(p.x); p.y += 0.5;
        if (p.y + p.x > 1.0) return length(p - vec2(0.25, 0.75)) - 0.35355;
        float m = 0.5 * max(p.x + p.y, 0.0);
        return min(length(p - vec2(0.0, 1.0)), length(p - m)) * sign(p.x - p.y);
      }
      float stem(vec2 p) { return max(abs(p.x) - 0.08 - max(-p.y - 0.25, 0.0) * 0.5, abs(p.y + 0.35) - 0.2); }
      float suit(vec2 p, float n) {
        if (n < 1.0) return min(heart(vec2(p.x, -p.y + 0.08)), stem(p));
        if (n < 2.0) return heart(p);
        if (n < 3.0) return min(min(length(p - vec2(0.0, 0.25)), min(length(p - vec2(0.24, -0.08)), length(p - vec2(-0.24, -0.08)))) - 0.23, stem(p));
        return (abs(p.x) * 1.35 + abs(p.y) - 0.55) * 0.6;
      }
      void main() {
        vec2 id = floor(vQ), f = fract(vQ) - 0.5;
        float edge = 0.5 - max(abs(f.x), abs(f.y));
        float line = 1.0 - smoothstep(0.012, 0.024, abs(edge - 0.05));
        // Back to upright inside the diamond, then draw its suit.
        vec2 u = vec2((f.x + f.y) / 2.5, (f.x - f.y) / 2.0) / ${(CELLS * 0.105).toFixed(4)};
        float d = suit(u, mod(id.x + 2.0 * id.y, 4.0));
        gl_FragColor = vec4(mod(id.x + id.y, 2.0), max(line, 1.0 - smoothstep(0.0, 0.03, d)), 0.0, 1.0);
      }`,
  });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
  quad.frustumCulled = false;
  const before = gl.getRenderTarget();
  gl.setRenderTarget(target);
  gl.render(quad, new THREE.Camera());
  gl.setRenderTarget(before);
  quad.geometry.dispose();
  material.dispose();
  return target;
}

/**
 * The floor (F48): a deep wine casino carpet of diamonds with small brass suits, lit only near the table and
 * lost in the dark further out, with the table's soft shadow on it. One draw, one baked texture.
 */
function Carpet() {
  const gl = useThree((s) => s.gl);
  const pattern = useMemo(() => bakeCarpet(gl), [gl]);
  useEffect(() => () => pattern.dispose(), [pattern]);
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        uniforms: {
          uPattern: { value: pattern.texture },
          uShade: { value: color(PALETTE.shade) },
          uDark: { value: color(PALETTE.voidWarm) },
          uWine: { value: color(PALETTE.railHi) },
          uCoral: { value: color(PALETTE.coralLo) },
          uBrass: { value: color(PALETTE.brass) },
        },
        vertexShader: /* glsl */ `
          varying vec2 vP; varying vec2 vQ;
          void main() {
            vP = position.xy;
            vQ = vec2(vP.x * 1.25 + vP.y, vP.x * 1.25 - vP.y) * ${(CELLS / TILE).toFixed(4)};
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }`,
        fragmentShader: /* glsl */ `
          uniform sampler2D uPattern; uniform vec3 uShade, uDark, uWine, uCoral, uBrass; varying vec2 vP; varying vec2 vQ;
          void main() {
            vec2 t = texture2D(uPattern, vQ).rg;
            vec3 c = mix(uDark, uWine, 0.35 + 0.65 * t.r);
            c = mix(c, uCoral * 0.3, t.r * 0.22);
            c = mix(c, uBrass, 0.2 * t.g);
            float far = length(vP * vec2(0.62, 1.0));
            c = mix(c * 0.3, uShade, 0.75 * (1.0 - smoothstep(1.0, 2.2, far)));
            gl_FragColor = vec4(c, 1.0 - smoothstep(1.0, 3.0, far));
          }`,
      }),
    [pattern],
  );
  return (
    <mesh position={[0, -0.755, 0]} rotation-x={-Math.PI / 2} material={material} renderOrder={-10}>
      <planeGeometry args={[14, 9]} />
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
      <Carpet />
      <LightCone />
      <DustMotes />
    </>
  );
}
