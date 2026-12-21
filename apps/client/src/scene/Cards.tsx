// Every card on the table in one InstancedMesh: one atlas texture, one draw call. A per-instance
// cell index picks the face; the back is fixed. Cards hop between resting places with Mover.
import { useEffect, useMemo, useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { useStage, type Stage } from "../state/stage";
import { cardAtlas, cardCell, ATLAS_COLS, ATLAS_ROWS, BACK_CELL } from "./cardAtlas";
import { boardSpot, CARD, DECK_SPOT, MUCK_SPOT, type SeatSpot } from "./layout";
import { Mover } from "./motion";

const SLOTS = 15 * 2 + 5;
const boardSlot = (i: number) => 30 + i;

function cardGeometry() {
  const front = new THREE.PlaneGeometry(CARD.w, CARD.h);
  front.translate(0, 0, 0.0009);
  const back = new THREE.PlaneGeometry(CARD.w, CARD.h);
  back.rotateY(Math.PI);
  back.translate(0, 0, -0.0009);
  const side = (g: THREE.BufferGeometry, v: number) =>
    g.setAttribute("aSide", new THREE.Float32BufferAttribute(new Array(g.attributes.position.count).fill(v), 1));
  side(front, 1);
  side(back, 0);
  return mergeGeometries([front, back])!;
}

function cardMaterial(map: THREE.Texture) {
  const m = new THREE.MeshStandardMaterial({ map, roughness: 0.48, metalness: 0, alphaTest: 0.5 });
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace(
        "#include <common>",
        "#include <common>\nattribute float aSide;\nattribute float aCell;\nattribute float aGlow;\nvarying float vGlow;",
      )
      .replace(
        "#include <uv_vertex>",
        `#include <uv_vertex>
        {
          float cell = aSide > 0.5 ? aCell : ${BACK_CELL.toFixed(1)};
          float col = mod(cell, ${ATLAS_COLS.toFixed(1)});
          float row = floor(cell / ${ATLAS_COLS.toFixed(1)});
          vMapUv = vec2((col + uv.x) / ${ATLAS_COLS.toFixed(1)}, 1.0 - (row + 1.0 - uv.y) / ${ATLAS_ROWS.toFixed(1)});
        }
        vGlow = aGlow;`,
      );
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying float vGlow;")
      .replace(
        "#include <emissivemap_fragment>",
        "#include <emissivemap_fragment>\ntotalEmissiveRadiance += vec3(1.0, 0.74, 0.34) * vGlow * 0.42;",
      );
  };
  return m;
}

const euler = new THREE.Euler(0, 0, 0, "YXZ");
const q = (x: number, y: number, z = 0) => new THREE.Quaternion().setFromEuler(euler.set(x, y, z, "YXZ"));
const FACE_UP = -Math.PI / 2;
const FACE_DOWN = Math.PI / 2;

interface Props {
  spots: SeatSpot[];
  mySeat: number | null;
}

export function Cards({ spots, mySeat }: Props) {
  const [map, setMap] = useState<THREE.Texture | null>(null);
  useEffect(() => {
    void cardAtlas().then(setMap);
  }, []);
  if (!map) return null;
  return <CardsMesh map={map} spots={spots} mySeat={mySeat} />;
}

function CardsMesh({ map, spots, mySeat }: Props & { map: THREE.Texture }) {
  const mesh = useRef<THREE.InstancedMesh>(null!);
  const geometry = useMemo(() => {
    const g = cardGeometry();
    g.setAttribute("aCell", new THREE.InstancedBufferAttribute(new Float32Array(SLOTS), 1).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute("aGlow", new THREE.InstancedBufferAttribute(new Float32Array(SLOTS), 1).setUsage(THREE.DynamicDrawUsage));
    return g;
  }, []);
  const material = useMemo(() => cardMaterial(map), [map]);
  const movers = useMemo(() => Array.from({ length: SLOTS }, () => new Mover()), []);
  const glow = useMemo(() => ({ cur: new Float32Array(SLOTS), target: new Float32Array(SLOTS) }), []);
  const dirty = useRef(true);
  const tmp = useMemo(() => ({ m: new THREE.Matrix4(), s: new THREE.Vector3() }), []);

  useEffect(() => () => {
    geometry.dispose();
    material.dispose();
  }, [geometry, material]);

  useEffect(() => {
    const deckQ = q(FACE_DOWN, 0.4);
    const apply = (st: Stage, first: boolean) => {
      const now = performance.now() / 1000;
      const cells = geometry.attributes.aCell as THREE.InstancedBufferAttribute;
      const hl = new Set(st.highlight);
      const place = (slot: number, pos: THREE.Vector3, quat: THREE.Quaternion, scale: number, o: Parameters<Mover["moveTo"]>[4]) => {
        if (first) movers[slot].snap(pos, quat, scale);
        else movers[slot].moveTo(pos, quat, scale, now, o);
      };
      // Hole cards
      for (let seat = 0; seat < 15; seat++) {
        const s = st.seats[seat];
        const spot = spots[seat];
        for (let k = 0; k < 2; k++) {
          const slot = seat * 2 + k;
          const card = s.hole?.[k] ?? null;
          cells.setX(slot, card ? cardCell(card) : BACK_CELL);
          glow.target[slot] = card && hl.has(card) ? 1 : 0;
          if (!spot || !s.inHand || s.dealt <= k) {
            place(slot, DECK_SPOT, deckQ, 0, { dur: 0.4, arc: 0.04 });
            continue;
          }
          if (s.folded) {
            const muck = MUCK_SPOT.clone().add(new THREE.Vector3((k - 0.5) * 0.04, 0.001 * k, 0));
            place(slot, muck, q(FACE_DOWN, spot.yaw + k * 0.6), 0, { dur: 0.45, arc: 0.08 });
            continue;
          }
          const side = k === 0 ? -1 : 1;
          if (seat === mySeat) {
            // Your own cards: bigger, lifted and tilted towards you.
            const pos = spot.cards.clone().addScaledVector(spot.normal, 0.04).addScaledVector(spot.tangent, side * 0.105);
            pos.y = 0.05 + k * 0.004;
            const up = card !== null;
            place(slot, pos, q(up ? FACE_UP + 0.5 : FACE_DOWN, spot.yaw, up ? -side * 0.06 : 0), 1.6, {
              dur: 0.42,
              arc: 0.12,
            });
          } else {
            const pos = spot.cards.clone().addScaledVector(spot.tangent, side * 0.036);
            pos.y = 0.003 + k * 0.0018;
            const up = card !== null;
            place(slot, pos, q(up ? FACE_UP : FACE_DOWN, spot.yaw - side * 0.09), 1, { dur: 0.4, arc: up ? 0.1 : 0.07 });
          }
        }
      }
      // Board
      for (let i = 0; i < 5; i++) {
        const slot = boardSlot(i);
        const card = st.board[i];
        cells.setX(slot, card ? cardCell(card) : BACK_CELL);
        glow.target[slot] = card && hl.has(card) ? 1 : 0;
        if (!card) {
          place(slot, DECK_SPOT, deckQ, 0, { dur: 0.4, arc: 0.04 });
          continue;
        }
        const pos = boardSpot(i);
        pos.y = 0.003;
        place(slot, pos, q(FACE_UP, 0), 1, { dur: i === 4 ? 0.62 : 0.48, arc: 0.14, overshoot: 1.6 });
      }
      cells.needsUpdate = true;
      dirty.current = true;
    };
    apply(useStage.getState(), true);
    return useStage.subscribe((st, prev) => {
      if (st.seats !== prev.seats || st.board !== prev.board || st.highlight !== prev.highlight) apply(st, false);
    });
  }, [spots, mySeat, geometry, movers, glow]);

  useFrame((_, dt) => {
    const now = performance.now() / 1000;
    let changed = dirty.current;
    for (let i = 0; i < SLOTS; i++) {
      if (movers[i].update(now)) changed = true;
    }
    const glowAttr = geometry.attributes.aGlow as THREE.InstancedBufferAttribute;
    let glowChanged = false;
    for (let i = 0; i < SLOTS; i++) {
      const t = glow.target[i] * (0.75 + 0.25 * Math.sin(now * 4));
      const g = glow.cur[i] + (t - glow.cur[i]) * Math.min(1, dt * 8);
      if (Math.abs(g - glow.cur[i]) > 1e-4) {
        glow.cur[i] = g;
        glowAttr.setX(i, g);
        glowChanged = true;
      }
    }
    if (glowChanged) glowAttr.needsUpdate = true;
    if (!changed) return;
    dirty.current = false;
    for (let i = 0; i < SLOTS; i++) {
      const mv = movers[i];
      const s = Math.max(mv.scale, 0.0001);
      tmp.m.compose(mv.pos, mv.quat, tmp.s.set(s, s, s));
      mesh.current.setMatrixAt(i, tmp.m);
    }
    mesh.current.instanceMatrix.needsUpdate = true;
  });

  return <instancedMesh ref={mesh} args={[geometry, material, SLOTS]} castShadow frustumCulled={false} />;
}
