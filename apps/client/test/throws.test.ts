import { describe, expect, it, vi } from "vitest";
import { EMOTES, THROWABLES } from "@poker/protocol";
import { EMOTE_SPRITE } from "../src/audio/emoteSprite";
import { pickVariant } from "../src/audio/mixer";
import { clipFor, DIVE_S } from "../src/audio/emoteSfx";
import { EMOTE_ICON, EMOTE_STYLE, emoteMs, LGTV_BURST, SHOWSTOPPERS, THROW_ICON, THROW_STYLE } from "../src/shared/emotes";

// The sound engine reads its saved mix as it loads; there is no browser here.
vi.hoisted(() => vi.stubGlobal("localStorage", { getItem: () => null, setItem: () => {} }));

describe("emotes and throwables", () => {
  it("every emote and throwable has an icon, every throwable a style", () => {
    for (const e of EMOTES) expect(EMOTE_ICON[e], e).toBeTruthy();
    for (const t of THROWABLES) {
      expect(THROW_ICON[t], t).toBeTruthy();
      expect(THROW_STYLE[t], t).toBeTruthy();
    }
  });

  it("every emote has a move, and the showstoppers are real emotes", () => {
    for (const e of EMOTES) expect(EMOTE_STYLE[e].motion, e).toBeTruthy();
    for (const e of SHOWSTOPPERS) expect(EMOTES).toContain(e);
  });

  it("every emote and throwable has its own recorded clips in the sprite", () => {
    const keys = Object.keys(EMOTE_SPRITE);
    for (const e of EMOTES) expect(pickVariant(e, keys, undefined, () => 0), e).not.toBeNull();
    for (const t of THROWABLES) for (const clip of clipFor(t)) expect(pickVariant(clip, keys, undefined, () => 0), `${t} -> ${clip}`).not.toBeNull();
  });

  it("clips last as long as what they play over", () => {
    // audio/ may not import shared/ (architecture test), so these times are copies: keep them equal.
    expect(DIVE_S).toBe(THROW_STYLE.plane.time);
    expect(EMOTE_SPRITE.dive_1[1]).toBeGreaterThanOrEqual(DIVE_S * 1000);
    expect(EMOTE_SPRITE.lgtv_1[1]).toBeGreaterThan(LGTV_BURST * 1000 + 500);
    // A sound never outlives its emote by much (the tail is only the room fading).
    for (const e of EMOTES) expect(EMOTE_SPRITE[`${e}_1`][1], e).toBeLessThanOrEqual(emoteMs(e));
  });
});
