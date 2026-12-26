// Every card on the table in one InstancedMesh: one atlas texture, one draw call. A per-instance
// cell index picks the face; the back is fixed. Cards hop between resting places with Mover.
import { useEffect, useMemo, useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { MAX_SEATS, useStage, type Stage } from "../../state/stage";
import { useUi } from "../../state/ui";
import { cardAtlas, cardCell, ATLAS_COLS, ATLAS_ROWS, BACK_CELL } from "./cardAtlas";
import { BOARD_SCALE, boardSpot, CARD, DECK_SPOT, HAND_ABOVE, type SeatSpot } from "../../layout/layout";
import { Mover, type MoveOpts } from "../../anim/motion";
import { PALETTE } from "../theme";
import { ACTION_MOTION } from "../../shared/actionTiming";
import { cardGeometry, SWEEP_TIME } from "./cardFeel";
import { PEEL_ANGLE, peelOffset } from "../../anim/dramaMotion";
import { T } from "@poker/protocol";

export { cardGeometry };

const SLOTS = MAX_SEATS * 2 + 5;
const boardSlot = (i: number) => MAX_SEATS * 2 + i;

/** Per-instance attributes every card mesh carries (see cardMaterial). */
export function addCardAttributes(g: THREE.BufferGeometry, count: number) {
  for (const [name, fill] of [["aCell", BACK_CELL], ["aGlow", 0], ["aSweep", -100], ["aSheen", 0]] as const)
    g.setAttribute(name, new THREE.InstancedBufferAttribute(new Float32Array(count).fill(fill), 1).setUsage(THREE.DynamicDrawUsage));
  return g;
}

const EDGE = new THREE.Color(PALETTE.ivoryEdge);
const glsl = (c: THREE.Color, k = 1) => `vec3(${(c.r * k).toFixed(4)}, ${(c.g * k).toFixed(4)}, ${(c.b * k).toFixed(4)})`;

/**
 * The card material. `gain` scales the printed art: under the table's key spot full-strength ivory
 * goes past white and AgX + bloom wash it out, so table cards print a little darker than hero cards.
 * `roughness`: table cards are matt, or the lamp overhead mirrors into the view from above and greys them out.
 * Shader extras, all per instance: the atlas cell, the showdown glow, a one-shot gloss sweep that
 * starts at `aSweep` (seconds, the material's `uTime` clock) and a hover sheen (`aSheen`, 0–1) that
 * slides with the card's tilt.
 */
export function cardMaterial(map: THREE.Texture, gain = 1, roughness = 0.42) {
  const m = new THREE.MeshStandardMaterial({ map, roughness, metalness: 0 });
  const uTime = { value: 0 };
  m.userData.uTime = uTime;
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = uTime;
    sh.vertexShader = sh.vertexShader
      .replace(
        "#include <common>",
        `#include <common>
        attribute float aSide; attribute float aCell; attribute float aGlow; attribute float aSweep; attribute float aSheen;
        uniform float uTime;
        varying float vGlow; varying float vSide; varying float vSweep; varying float vSheen; varying vec2 vCardUv; varying vec3 vViewN;`,
      )
      .replace(
        "#include <uv_vertex>",
        `#include <uv_vertex>
        {
          float cell = aSide > 0.5 && aSide < 1.5 ? aCell : ${BACK_CELL.toFixed(1)};
          float col = mod(cell, ${ATLAS_COLS.toFixed(1)});
          float row = floor(cell / ${ATLAS_COLS.toFixed(1)});
          vMapUv = vec2((col + uv.x) / ${ATLAS_COLS.toFixed(1)}, 1.0 - (row + 1.0 - uv.y) / ${ATLAS_ROWS.toFixed(1)});
        }
        vGlow = aGlow;
        vSide = aSide;
        vSweep = (uTime - aSweep) / ${SWEEP_TIME.toFixed(3)};
        vSheen = aSheen;
        vCardUv = uv;`,
      )
      .replace("#include <defaultnormal_vertex>", "#include <defaultnormal_vertex>\nvViewN = normalize(transformedNormal);");
    sh.fragmentShader = sh.fragmentShader
      .replace(
        "#include <common>",
        "#include <common>\nvarying float vGlow; varying float vSide; varying float vSweep; varying float vSheen; varying vec2 vCardUv; varying vec3 vViewN;",
      )
      .replace(
        "#include <map_fragment>",
        `#include <map_fragment>
        // The edge band is plain card stock, a shade darker than the face.
        if (vSide > 1.5) diffuseColor.rgb = ${glsl(EDGE, 0.82)};
        else diffuseColor.rgb *= ${gain.toFixed(3)};`,
      )
      // aGlow > 0: part of the winning hand, a warm rim of light around the card edge.
      // aGlow < 0: a card that didn't play at showdown, dimmed a little so the winners stand out.
      // Below −1: a folded card, blacked out further, gloss included (see the end of the shader).
      .replace(
        "#include <color_fragment>",
        "#include <color_fragment>\ndiffuseColor.rgb *= 1.0 + min(vGlow, 0.0) * 0.4;",
      )
      .replace(
        "#include <emissivemap_fragment>",
        `#include <emissivemap_fragment>
        {
          vec2 d = abs(vCardUv - 0.5) * 2.0;
          float edge = max(d.x, d.y);
          float rim = smoothstep(0.88, 0.97, edge);
          totalEmissiveRadiance += vec3(1.0, 0.72, 0.32) * max(vGlow, 0.0) * rim * 1.35;
          if (vSide < 1.5) {
            // Diagonal across the card, 0 at the top-left corner to 1 at the bottom-right.
            float p = vCardUv.x * 0.55 + (1.0 - vCardUv.y) * 0.45;
            // One-shot sweep: a bright bar crosses the card once (a reveal, a hover).
            float head = vSweep * 1.5 - 0.25;
            float sweep = exp(-pow((p - head) * 9.0, 2.0)) * step(0.0, vSweep) * step(vSweep, 1.0);
            // Hover sheen: a wide soft bar that slides as the card tilts under the pointer.
            float at = 0.5 - vViewN.x * 2.2 + vViewN.y * 1.6;
            float sheen = exp(-pow((p - at) * 3.2, 2.0)) * vSheen;
            totalEmissiveRadiance += vec3(1.0, 0.96, 0.88) * (sweep * 0.6 + sheen * 0.24);
          }
        }`,
      )
      .replace(
        "#include <dithering_fragment>",
        "#include <dithering_fragment>\ngl_FragColor.rgb *= mix(1.0, 0.3, clamp(-vGlow - 1.0, 0.0, 1.0));",
      );
  };
  return m;
}

const euler = new THREE.Euler(0, 0, 0, "YXZ");
const FAN_X = new THREE.Vector3();
const q = (x: number, y: number, z = 0) => new THREE.Quaternion().setFromEuler(euler.set(x, y, z, "YXZ"));
const FACE_UP = -Math.PI / 2;
const FACE_DOWN = Math.PI / 2;
/** Extra turns a card unwinds when tossed off the deck: hole cards spin more, the board a touch. */
const DEAL_SPIN = 1;
const BOARD_SPIN = 0.25;
/** A fold (J.2): flicked a little towards the middle, low and flat, tips and wobbles down, and stays there dark. */
const FOLD: MoveOpts = {
  dur: ACTION_MOTION.fold.dur,
  arc: ACTION_MOTION.fold.arc,
  land: ACTION_MOTION.fold.land,
  overshoot: 0,
  wobble: 0.22,
  tumbleRadius: CARD.h / 2,
};
/** How far folded cards slide from their seat towards the middle of the table (m). */
const FOLD_PUSH = 0.07;
/** aGlow for a folded card: the shader dims by 0.4 per unit, so −2 leaves it at a fifth of its brightness. */
const FOLD_DIM = -2;

interface Props {
  spots: SeatSpot[];
  mySeat: number | null;
}

export function Cards({ spots, mySeat }: Props) {
  const [map, setMap] = useState<THREE.Texture | null>(null);
  const fourColor = useUi((s) => s.fourColor);
  useEffect(() => {
    let live = true;
    void cardAtlas(fourColor).then((t) => live && setMap(t));
    return () => {
      live = false;
    };
  }, [fourColor]);
  if (!map) return null;
  return <CardsMesh map={map} spots={spots} mySeat={mySeat} />;
}

function CardsMesh({ map, spots, mySeat }: Props & { map: THREE.Texture }) {
  const mesh = useRef<THREE.InstancedMesh>(null!);
  const geometry = useMemo(() => {
    return addCardAttributes(cardGeometry(), SLOTS);
  }, []);
  // Printed a little darker than the hero cards: see cardMaterial.
  const material = useMemo(() => cardMaterial(map, 0.8, 0.8), [map]);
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
    const apply = (st: Stage, first: boolean, prev?: Stage) => {
      const now = performance.now() / 1000;
      const cells = geometry.attributes.aCell as THREE.InstancedBufferAttribute;
      const sweeps = geometry.attributes.aSweep as THREE.InstancedBufferAttribute;
      // A card that turns face up (or joins the winning hand) gets one gloss sweep as it lands.
      const reveal = (slot: number, cell: number, wins: boolean, dur: number) => {
        const was = cells.getX(slot);
        if (!first && cell !== BACK_CELL && (was !== cell || (wins && glow.target[slot] <= 0))) sweeps.setX(slot, now + dur * 0.8);
        cells.setX(slot, cell);
      };
      const hl = new Set(st.highlight);
      // Every card move may flip (the Mover only does when the card turns over); one that leaves
      // the deck is tossed with a spin that unwinds as it lands (J.1).
      const place = (slot: number, pos: THREE.Vector3, quat: THREE.Quaternion, scale: number, o: MoveOpts, spin = 0) => {
        const mv = movers[slot];
        if (first) return mv.snap(pos, quat, scale);
        const fromDeck = mv.toScale === 0 && scale > 0;
        mv.moveTo(pos, quat, scale, now, { flipRadius: CARD.h / 2, ...o, spin: fromDeck ? spin : (o.spin ?? 0) });
      };
      // Hole cards
      for (let seat = 0; seat < MAX_SEATS; seat++) {
        const s = st.seats[seat];
        const spot = spots[seat];
        for (let k = 0; k < 2; k++) {
          const slot = seat * 2 + k;
          const card = s.hole?.[k] ?? null;
          const cardWins = !!card && hl.has(card);
          reveal(slot, card ? cardCell(card) : BACK_CELL, cardWins, 0.4);
          // Folded and not turned up afterwards: blacked out where it lies.
          const dark = s.folded && !(s.shown && card);
          glow.target[slot] = dark ? FOLD_DIM : card && hl.size ? (cardWins ? 1 : -1) : 0;
          if (!spot || !s.inHand || s.dealt <= k) {
            place(slot, DECK_SPOT, deckQ, 0, { dur: 0.4, arc: 0.04 });
            continue;
          }
          const side = k === 0 ? -1 : 1;
          // Folded cards stay face down in front of the seat, nudged towards the middle and darkened,
          // until the hand is over (turned up afterwards, they sit face up at the seat instead).
          // Yours stay in the hero layer too (HeroHand), unless the view is from above.
          if (dark && !(seat === mySeat && !st.overview)) {
            const pos = spot.cards.clone().addScaledVector(spot.tangent, side * 0.05);
            pos.x -= pos.x * FOLD_PUSH;
            pos.z -= pos.z * FOLD_PUSH;
            pos.y = 0.002 + k * 0.0018;
            place(slot, pos, q(FACE_DOWN, spot.yaw - side * 0.22), 1, { ...FOLD, delay: k * 0.025 });
            continue;
          }
          if (seat === mySeat && !(s.folded && s.shown) && !(st.overview && card)) {
            // Your own cards live in the hero layer (HeroHand). Here they wait, hidden, at your rail spot.
            const pos = spot.cards.clone().addScaledVector(spot.tangent, side * 0.046);
            pos.y = 0.003 + k * 0.0018;
            place(slot, pos, q(FACE_DOWN, spot.yaw), 0, { dur: 0.2 });
          } else {
            const up = card !== null;
            const big = up && st.overview ? HAND_ABOVE.scale : 1;
            // Face up, a hand turns to face you and fans left to right, so it reads like the board
            // from any seat (Y12: a far seat's 6 no longer reads as a 9). Face down it points at its player.
            const pos = up ? spot.cards.clone().add(FAN_X.set(side * HAND_ABOVE.fan * big, 0, 0)).addScaledVector(spot.normal, st.overview ? -HAND_ABOVE.inward : 0) : spot.cards.clone().addScaledVector(spot.tangent, side * 0.046);
            // Winning hole cards rise off the felt with the winning board cards (J.5), the pair together, so
            // a lone winning card never covers its partner's index.
            pos.y = (up && s.hole!.some((c) => hl.has(c)) ? 0.03 : 0.003) + k * 0.0018;
            place(slot, pos, q(up ? FACE_UP : FACE_DOWN, up ? -side * 0.09 : spot.yaw - side * 0.09), big * (cardWins ? 1.06 : 1), { dur: up ? 0.5 : 0.42, arc: up ? 0.05 : 0.09 }, DEAL_SPIN);
          }
        }
      }
      // Board
      for (let i = 0; i < 5; i++) {
        const slot = boardSlot(i);
        const card = st.board[i];
        const wins = !!card && hl.has(card);
        // Face down in the flop pile or the squeeze: printed as a back, so the gloss sweep waits for the flip.
        const hidden = (st.flopPile && i < 3) || (i === 4 && !!st.squeeze);
        reveal(slot, card && !hidden ? cardCell(card) : BACK_CELL, wins, i === 4 ? 0.62 : 0.48);
        glow.target[slot] = card && hl.size ? (wins ? 1 : -1) : 0;
        if (!card) {
          place(slot, DECK_SPOT, deckQ, 0, { dur: 0.4, arc: 0.04 });
          continue;
        }
        // J.4: the flop first lands as one face-down pile on the first spot, then fans out face up,
        // left to right; a squeezed river lands face down, peels up slowly about its near edge, then snaps over.
        if (st.flopPile && i < 3) {
          const pile = boardSpot(0).setY(0.003 + i * 0.0018);
          place(slot, pile, q(FACE_DOWN, (i - 1) * 0.04), BOARD_SCALE, { dur: 0.4, arc: 0.1, overshoot: 0.6, delay: i * 0.02 }, BOARD_SPIN);
          continue;
        }
        if (i === 4 && st.squeeze) {
          const pos = boardSpot(4).setY(0.003);
          if (st.squeeze === "down") {
            place(slot, pos, q(FACE_DOWN, 0), BOARD_SCALE, { dur: 0.42, arc: 0.1, overshoot: 0.6 }, BOARD_SPIN);
          } else {
            const { dy, dz } = peelOffset(PEEL_ANGLE, (CARD.h / 2) * BOARD_SCALE);
            pos.y += dy;
            pos.z += dz;
            place(slot, pos, q(FACE_DOWN + PEEL_ANGLE, 0), BOARD_SCALE, { dur: T.squeezePeel / 1000, arc: 0, overshoot: 0 });
          }
          continue;
        }
        const pos = boardSpot(i);
        // Winning cards rise a little off the felt at showdown.
        pos.y = wins ? 0.03 : 0.003;
        const fanning = i < 3 && prev?.flopPile;
        const fan: MoveOpts = fanning ? { dur: 0.46, arc: 0.035, overshoot: 1.2, delay: i * 0.08 } : { dur: i === 4 ? 0.62 : i === 3 ? 0.56 : 0.5, arc: wins ? 0.04 : 0.1, overshoot: 1.6 };
        place(slot, pos, q(FACE_UP, 0), BOARD_SCALE * (wins ? 1.06 : 1), fan, BOARD_SPIN);
      }
      cells.needsUpdate = true;
      sweeps.needsUpdate = true;
      dirty.current = true;
    };
    apply(useStage.getState(), true);
    return useStage.subscribe((st, prev) => {
      if (st.seats !== prev.seats || st.board !== prev.board || st.highlight !== prev.highlight || st.flopPile !== prev.flopPile || st.squeeze !== prev.squeeze || st.overview !== prev.overview) apply(st, false, prev);
    });
  }, [spots, mySeat, geometry, movers, glow]);

  useFrame((_, dt) => {
    const now = performance.now() / 1000;
    material.userData.uTime.value = now;
    let changed = dirty.current;
    for (let i = 0; i < SLOTS; i++) {
      if (movers[i].update(now)) changed = true;
    }
    const glowAttr = geometry.attributes.aGlow as THREE.InstancedBufferAttribute;
    let glowChanged = false;
    for (let i = 0; i < SLOTS; i++) {
      const t = glow.target[i] > 0 ? glow.target[i] * (0.8 + 0.2 * Math.sin(now * 4)) : glow.target[i];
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
      tmp.m.compose(mv.pos, mv.quat, tmp.s.set(s * mv.sx, s * mv.sy, s));
      mesh.current.setMatrixAt(i, tmp.m);
    }
    mesh.current.instanceMatrix.needsUpdate = true;
  });

  return <instancedMesh ref={mesh} args={[geometry, material, SLOTS]} castShadow frustumCulled={false} />;
}
