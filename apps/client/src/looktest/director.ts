// Scripted demo hand: shuffle → deal → betting → flop/turn/river → showdown → pot → reset.
// Rebuilt from a clean reset every cycle so it never drifts.
import gsap from "gsap";
import * as THREE from "three";
import type { Theme } from "./themes";
import { CHIP_H, CHIPS_PER_SEAT, SEATS, type Layout } from "./layout";
import type { Rig } from "./Pieces";
import { sfx } from "./sfx";

type Pos = { x: number; y: number; z: number };

export function runDemo(rig: Rig, L: Layout, theme: Theme, onPhase: (p: string) => void) {
  let tl: gsap.core.Timeline | null = null;
  let dead = false;
  const th = theme.cardThickness;
  const cardY = th / 2 + 0.003;
  const stackY = (i: number) => CHIP_H / 2 + i * CHIP_H;

  const reset = () => {
    rig.cards.forEach((c, i) => {
      c.visible = true;
      c.scale.setScalar(1);
      c.position.set(L.deck.x, cardY + i * th, L.deck.z);
      c.rotation.set(0, 0, Math.PI);
    });
    rig.chips.forEach((stack, s) =>
      stack.forEach((chip, i) => {
        chip.position.set(L.stack[s].x, stackY(i), L.stack[s].z);
        chip.rotation.set(0, (s * 7 + i) * 0.7, 0);
      }),
    );
    rig.avatars.forEach((a) => a && (a.position.set(0, 0, 0), a.scale.setScalar(1), a.rotation.set(0, 0, 0)));
    if (rig.ring) {
      const [a, b] = L.hole[5];
      rig.ring.position.set((a.x + b.x) / 2, 0.012, (a.z + b.z) / 2);
      rig.ring.scale.setScalar(0.0001);
    }
  };

  const build = () => {
    const tl = gsap.timeline();
    const call = (fn: () => void, at: number) => tl.call(fn, [], at);

    const fly = (o: THREE.Object3D, to: Pos, at: number, dur: number, arc: number, ease = "power2.out") => {
      tl.to(o.position, { x: to.x, z: to.z, duration: dur, ease }, at);
      tl.to(o.position, { y: to.y + arc, duration: dur * 0.45, ease: "sine.out" }, at);
      tl.to(o.position, { y: to.y, duration: dur * 0.55, ease: "power2.in" }, at + dur * 0.45);
    };
    const squash = (o: THREE.Object3D, at: number, amt = 0.5) => {
      tl.to(o.scale, { x: 1 + amt * 0.25, y: 1 - amt, z: 1 + amt * 0.25, duration: 0.05, ease: "power1.out" }, at);
      tl.to(o.scale, { x: 1, y: 1, z: 1, duration: 0.4, ease: "elastic.out(1, 0.35)" }, at + 0.05);
    };
    const flip = (o: THREE.Object3D, baseY: number, at: number, dur = 0.45, lift = 0.18) => {
      tl.to(o.position, { y: baseY + lift, duration: dur * 0.4, ease: "power2.out" }, at);
      tl.to(o.rotation, { z: 0, duration: dur * 0.6, ease: "back.out(1.6)" }, at + dur * 0.15);
      tl.to(o.position, { y: baseY, duration: dur * 0.45, ease: "power2.in" }, at + dur * 0.55);
      squash(o, at + dur, 0.4);
    };
    const hop = (s: number, at: number, h = 0.22) => {
      const a = rig.avatars[s];
      if (!a) return;
      tl.to(a.position, { y: h, duration: 0.14, ease: "power2.out", yoyo: true, repeat: 1 }, at);
      tl.to(a.scale, { y: 0.8, x: 1.12, z: 1.12, duration: 0.07, yoyo: true, repeat: 1 }, at + 0.28);
    };
    const shrug = (s: number, at: number) => {
      const a = rig.avatars[s];
      if (!a) return;
      tl.to(a.scale, { y: 0.82, x: 1.1, z: 1.1, duration: 0.18, ease: "power2.out", yoyo: true, repeat: 1 }, at);
      tl.to(a.rotation, { z: 0.15, duration: 0.18, yoyo: true, repeat: 1 }, at);
    };
    const phase = (p: string, at: number) => call(() => onPhase(p), at);

    let t = 0.3;
    phase("Shuffle", t);
    rig.cards.forEach((c, i) => {
      const d = i % 2 ? 1 : -1;
      for (const k of [0, 0.55]) {
        tl.to(c.position, { x: L.deck.x + d * 0.3, duration: 0.18, ease: "power2.out" }, t + k);
        tl.to(c.position, { x: L.deck.x, duration: 0.22, ease: "power2.in" }, t + k + 0.24);
      }
    });
    call(sfx.riffle, t + 0.24);
    call(sfx.riffle, t + 0.79);
    t += 1.3;

    // Deal two cards to every seat, starting left of the dealer.
    phase("Deal", t);
    const order = [1, 2, 3, 4, 5, 6, 7, 0];
    let k = 0;
    for (const r of [0, 1]) {
      for (const s of order) {
        const c = rig.cards[r * SEATS + s];
        const at = t + k * 0.085;
        const h = L.hole[s][r];
        fly(c, { x: h.x, y: cardY + r * 0.004, z: h.z }, at, 0.4, 0.45);
        tl.to(c.rotation, { y: L.holeRy[s] + Math.PI * 2, duration: 0.4, ease: "power2.out" }, at);
        squash(c, at + 0.4);
        const pitch = 0.9 + k * 0.025;
        call(() => sfx.slap(pitch), at + 0.38);
        k++;
      }
    }
    t += k * 0.085 + 0.5;

    // You peek at your cards.
    for (const r of [0, 1]) {
      flip(rig.cards[r * SEATS], cardY + r * 0.004, t + r * 0.12);
      call(sfx.flip, t + r * 0.12);
    }
    t += 0.9;

    // Betting round.
    phase("Betting", t);
    const moved: { chip: THREE.Group; seat: number; idx: number }[] = [];
    const liveCards = new Set([0, 8, 5, 13, 2, 10]);
    const bet = (s: number, n: number, at: number, slam = false) => {
      hop(s, at - 0.1);
      for (let j = 0; j < n; j++) {
        const idx = CHIPS_PER_SEAT - 1 - j;
        const chip = rig.chips[s][idx];
        const a = at + j * 0.06;
        fly(chip, { x: L.bet[s].x, y: stackY(j), z: L.bet[s].z }, a, slam ? 0.32 : 0.4, slam ? 0.55 : 0.25, slam ? "power3.in" : "power2.out");
        moved.push({ chip, seat: s, idx });
      }
      const land = at + (slam ? 0.32 : 0.38) + (n - 1) * 0.06;
      if (slam) {
        call(sfx.slam, land);
        for (const ci of liveCards) {
          const c = rig.cards[ci];
          tl.to(c.position, { y: `+=0.07`, duration: 0.07, ease: "power1.out", yoyo: true, repeat: 1 }, land);
        }
      } else {
        call(() => sfx.clack(n), at + 0.3);
      }
    };
    const fold = (s: number, at: number) => {
      shrug(s, at - 0.1);
      liveCards.delete(s);
      liveCards.delete(s + SEATS);
      for (const r of [0, 1]) {
        const c = rig.cards[r * SEATS + s];
        const a = at + r * 0.05;
        fly(c, { x: L.muck.x + r * 0.08, y: cardY, z: L.muck.z }, a, 0.45, 0.35, "power2.inOut");
        tl.to(c.rotation, { y: `+=${Math.PI * 1.5}`, duration: 0.45, ease: "power2.out" }, a);
        tl.to(c.scale, { x: 0, y: 0, z: 0, duration: 0.22, ease: "back.in(2)" }, a + 0.38);
      }
      call(sfx.flick, at);
    };

    bet(2, 2, t);
    fold(3, t + 0.75);
    fold(4, t + 1.05);
    bet(5, 4, t + 1.5, true);
    fold(6, t + 2.4);
    fold(7, t + 2.65);
    fold(1, t + 2.9);
    bet(0, 4, t + 3.3);
    fold(2, t + 4.0);
    t += 4.7;

    // Sweep bets into the pot.
    phase("Pot", t);
    moved.forEach(({ chip }, i) => {
      const p = L.potPile[i % L.potPile.length];
      fly(chip, { x: p.x, y: stackY(0) + p.y + Math.floor(i / 12) * CHIP_H, z: p.z }, t + i * 0.035, 0.4, 0.2);
    });
    call(() => sfx.clack(5), t + 0.3);
    t += 1.0;

    // Flop.
    phase("Flop", t);
    for (let i = 0; i < 3; i++) {
      const c = rig.cards[16 + i];
      const b = L.board[i];
      fly(c, { x: b.x, y: cardY, z: b.z }, t + i * 0.14, 0.42, 0.35);
      tl.to(c.rotation, { y: Math.PI * 2, duration: 0.42, ease: "power2.out" }, t + i * 0.14);
      call(() => sfx.slap(1.1), t + i * 0.14 + 0.4);
    }
    for (let i = 0; i < 3; i++) {
      flip(rig.cards[16 + i], cardY, t + 0.85 + i * 0.22, 0.4, 0.15);
      call(() => sfx.tick(1 + i * 0.12), t + 0.95 + i * 0.22);
    }
    t += 2.1;

    // Turn.
    phase("Turn", t);
    {
      const c = rig.cards[19];
      fly(c, { x: L.board[3].x, y: cardY, z: L.board[3].z }, t, 0.42, 0.35);
      tl.to(c.rotation, { y: Math.PI * 2, duration: 0.42, ease: "power2.out" }, t);
      call(() => sfx.slap(1.1), t + 0.4);
      call(() => sfx.drumroll(0.45), t + 0.5);
      flip(c, cardY, t + 0.95, 0.42, 0.2);
      call(() => sfx.tick(1.4), t + 1.05);
    }
    t += 1.7;

    // River: the slow one.
    phase("River", t);
    {
      const c = rig.cards[20];
      fly(c, { x: L.board[4].x, y: cardY, z: L.board[4].z }, t, 0.42, 0.35);
      tl.to(c.rotation, { y: Math.PI * 2, duration: 0.42, ease: "power2.out" }, t);
      call(() => sfx.slap(1.1), t + 0.4);
      call(() => sfx.drumroll(1.0), t + 0.45);
      flip(c, cardY, t + 1.45, 0.85, 0.45);
      call(sfx.hit, t + 1.85);
    }
    t += 2.6;

    // Showdown.
    phase("Showdown!", t);
    for (const [i, ci] of [5, 13].entries()) {
      flip(rig.cards[ci], cardY + i * 0.004, t + i * 0.15, 0.45, 0.25);
      call(sfx.flip, t + i * 0.15);
    }
    call(sfx.sting, t + 0.5);
    for (const ci of [5, 13]) {
      const c = rig.cards[ci];
      tl.to(c.position, { y: cardY + 0.22, duration: 0.3, ease: "back.out(2)" }, t + 0.7);
      tl.to(c.scale, { x: 1.15, y: 1.15, z: 1.15, duration: 0.3, ease: "back.out(2)" }, t + 0.7);
      tl.to(c.position, { y: cardY, duration: 0.3, ease: "power2.in" }, t + 1.5);
      tl.to(c.scale, { x: 1, y: 1, z: 1, duration: 0.3 }, t + 1.5);
    }
    if (rig.ring) tl.to(rig.ring.scale, { x: 1, y: 1, z: 1, duration: 0.45, ease: "back.out(2.2)" }, t + 0.7);
    hop(5, t + 0.75, 0.35);
    hop(5, t + 1.2, 0.3);
    for (const ci of [0, 8]) {
      tl.to(rig.cards[ci].rotation, { x: 0.08, duration: 0.4, ease: "power2.out", yoyo: true, repeat: 1 }, t + 0.8);
    }
    call(sfx.sad, t + 0.9);
    t += 1.9;

    // Ship it.
    phase("Kings full wins!", t);
    call(sfx.chaChing, t);
    const remaining = CHIPS_PER_SEAT - 4;
    moved.forEach(({ chip }, i) => {
      const a = t + i * 0.06;
      fly(chip, { x: L.stack[5].x, y: stackY(remaining + i), z: L.stack[5].z }, a, 0.45, 0.5);
      call(() => sfx.clack(1), a + 0.42);
    });
    t += moved.length * 0.06 + 1.0;

    // Clean up for the next hand.
    phase("Next hand", t);
    if (rig.ring) tl.to(rig.ring.scale, { x: 0.0001, y: 0.0001, z: 0.0001, duration: 0.25, ease: "back.in(2)" }, t);
    const onTable = [0, 8, 5, 13, 16, 17, 18, 19, 20];
    onTable.forEach((ci, i) => {
      const c = rig.cards[ci];
      const a = t + 0.1 + i * 0.04;
      fly(c, { x: L.deck.x, y: cardY + (12 + i) * th, z: L.deck.z }, a, 0.4, 0.3, "power2.inOut");
      tl.to(c.rotation, { x: 0, y: 0, z: Math.PI, duration: 0.4 }, a);
    });
    call(sfx.flick, t + 0.1);
    moved.forEach(({ chip, seat, idx }, i) => {
      fly(chip, { x: L.stack[seat].x, y: stackY(idx), z: L.stack[seat].z }, t + 0.3 + i * 0.03, 0.4, 0.3);
    });
    t += 1.4;
    tl.to({}, { duration: 0.01 }, t);
    return tl;
  };

  const cycle = () => {
    if (dead) return;
    tl?.kill();
    reset();
    tl = build();
    tl.eventCallback("onComplete", cycle);
  };
  cycle();

  return () => {
    dead = true;
    tl?.kill();
  };
}
