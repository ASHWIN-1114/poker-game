// The sound mix rules (audio/mixer.ts): pot-scaled weight, quiet routine sounds, variants that
// never repeat back to back, a distinct sound per action, music cues on their own bus, voice caps that keep stacked sounds from clipping, and the saved mix.
import { describe, expect, it } from "vitest";
import { CAPS, DEFAULT_MIX, TOTAL_CAP, Voices, busGain, jitterRate, parseMix, pickVariant, potWeight, recipe, type Layer, type Sfx } from "../src/audio/mixer";
import { SPRITE } from "../src/audio/sprite";

const KEYS = Object.keys(SPRITE);
const layers = (name: Sfx, size?: number) => recipe(name, size).filter((l): l is Layer => "prefix" in l);
const fx = (name: Sfx, size?: number) => layers(name, size).filter((l) => l.bus === "effects");
const loudness = (name: Sfx, size?: number) => fx(name, size).reduce((a, l) => a + l.gain, 0);
const ALL: Sfx[] = ["card", "flip", "fold", "shuffle", "chip", "chips", "check", "allin", "win", "river", "turn", "tick", "click", "pop", "sting"];

describe("recipes", () => {
  it("every sample a recipe asks for exists in the sprite", () => {
    for (const name of ALL)
      for (const size of [0, 0.1, 0.3, 0.6, 1])
        for (const l of layers(name, size)) expect(pickVariant(l.prefix, KEYS, undefined, () => 0), `${name} -> ${l.prefix}`).not.toBeNull();
  });

  it("routine sounds stay quiet: blinds and folds under the lightest real bet", () => {
    expect(loudness("chip", 0.1)).toBeLessThan(loudness("chip", 0.2));
    expect(loudness("fold")).toBeLessThan(0.3);
    expect(layers("chip", 0.1).map((l) => l.prefix)).toEqual(["lay"]);
  });

  it("bigger pots land heavier (bets, gathers, wins)", () => {
    for (const name of ["chip", "chips"] as Sfx[]) {
      let last = -1;
      for (const s of [0.2, 0.4, 0.6, 0.8, 1]) {
        const l = loudness(name, s);
        expect(l, `${name} @ ${s}`).toBeGreaterThan(last);
        last = l;
      }
    }
    expect(layers("chips", 1).length).toBeGreaterThan(layers("chips", 0).length);
    expect(layers("win", 0.2)[0].prefix).toBe("cuewin");
    expect(layers("win", 0.8)[0].prefix).toBe("cuebigwin");
    expect(layers("win", 0.5)[0].gain).toBeGreaterThan(layers("win", 0.1)[0].gain);
  });

  it("each action has its own sound: a double knock to check, a set-down stack to bet", () => {
    expect(layers("check").map((l) => l.prefix)).toEqual(["knock"]);
    expect(layers("chip", 0.3).map((l) => l.prefix)).toEqual(["stack"]);
    expect(layers("fold")[0].prefix).toBe("fold");
    expect(layers("flip")[0].prefix).toBe("flip");
    expect(new Set(["card", "flip", "fold", "check"].map((n) => layers(n as Sfx)[0].prefix)).size).toBe(4);
  });

  it("music cues ride the music bus, in tune (no pitch jitter), one at a time", () => {
    for (const name of ["win", "river", "shuffle", "allin"] as Sfx[]) {
      const cues = layers(name, 0.7).filter((l) => l.bus === "music");
      expect(cues.length, name).toBe(1);
      expect(cues[0].spread).toBe(0);
      expect(cues[0].group).toBe("cue");
    }
    expect(CAPS.cue).toBe(1);
    for (const name of ["card", "fold", "check", "chip", "chips"] as Sfx[]) expect(layers(name).every((l) => l.bus === "effects"), name).toBe(true);
  });

  it("no single sound can stack past full scale before the compressor", () => {
    for (const name of ALL) for (const s of [0, 0.5, 1]) expect(loudness(name, s), name).toBeLessThanOrEqual(1.6);
  });
});

describe("potWeight", () => {
  it("is 0 for nothing, rises on a log scale of big blinds, tops out at 200 bb", () => {
    expect(potWeight(0, 10)).toBe(0);
    expect(potWeight(10, 10)).toBe(0);
    expect(potWeight(100, 10)).toBeCloseTo(0.435, 2);
    expect(potWeight(1000, 10)).toBeCloseTo(0.869, 2);
    expect(potWeight(2000, 10)).toBe(1);
    expect(potWeight(1e9, 10)).toBe(1);
  });
});

describe("variants and pitch", () => {
  it("never repeats the last variant when there is a choice", () => {
    let last: string | undefined;
    for (let i = 0; i < 500; i++) {
      const k = pickVariant("deal", KEYS, last, Math.random)!;
      expect(k).not.toBe(last);
      expect(k.startsWith("deal_")).toBe(true);
      last = k;
    }
    expect(pickVariant("shuffle", KEYS, "shuffle_1", Math.random)).toBe("shuffle_1"); // only one: reuse it
  });

  it("pitch jitter stays within the spread", () => {
    for (const r of [0, 0.5, 0.999]) {
      const rate = jitterRate(0.05, () => r);
      expect(rate).toBeGreaterThanOrEqual(0.95);
      expect(rate).toBeLessThanOrEqual(1.05);
    }
  });
});

describe("voice caps", () => {
  it("keeps each group and the total under their caps, cutting the oldest", () => {
    const v = new Voices();
    let id = 0;
    for (let i = 0; i < 50; i++) {
      const group = (["chip", "card", "chip", "ui"] as const)[i % 4];
      const cut = v.admit(group, i);
      v.add(++id, group, i);
      expect(v.count).toBeLessThanOrEqual(TOTAL_CAP);
      if (cut.length) expect(Math.min(...cut)).toBeLessThan(id);
    }
    const chips = new Voices();
    for (let i = 1; i <= 20; i++) {
      chips.admit("chip", i);
      chips.add(i, "chip", i);
    }
    expect(chips.count).toBe(CAPS.chip);
  });
});

describe("saved mix", () => {
  it("falls back to defaults on missing or broken data and clamps values", () => {
    expect(parseMix(null, null)).toEqual(DEFAULT_MIX);
    expect(parseMix("{not json", null)).toEqual(DEFAULT_MIX);
    expect(parseMix(JSON.stringify({ effects: 2, music: -1, ambience: 0.4, muted: true }), null)).toEqual({ effects: 1, music: 0, muted: true });
  });
  it("keeps the old single volume as the effects level", () => {
    expect(parseMix(null, "0.4").effects).toBe(0.4);
  });
  it("mute silences both buses; there is no background bus", () => {
    const m = { ...DEFAULT_MIX, muted: true };
    expect(busGain(m, "effects") + busGain(m, "music")).toBe(0);
    expect(Object.keys(DEFAULT_MIX).sort()).toEqual(["effects", "music", "muted"]);
  });
});
