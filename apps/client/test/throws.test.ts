import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { EMOTES, THROWABLES } from "@poker/protocol";
import { EMOTE_ICON, THROW_ICON, THROW_STYLE } from "../src/shared/emotes";

describe("emotes and throwables", () => {
  it("every emote and throwable has an icon, every throwable a style", () => {
    for (const e of EMOTES) expect(EMOTE_ICON[e], e).toBeTruthy();
    for (const t of THROWABLES) {
      expect(THROW_ICON[t], t).toBeTruthy();
      expect(THROW_STYLE[t], t).toBeTruthy();
    }
  });

  it("the plane's crash sound fires when the animation hits the buildings", () => {
    // audio/ may not import shared/ (architecture test), so the share is a copy: keep them equal.
    const src = readFileSync(new URL("../src/audio/throwSfx.ts", import.meta.url), "utf8");
    const share = Number(/PLANE_HIT = ([\d.]+)/.exec(src)?.[1]);
    expect(share).toBe(THROW_STYLE.plane.hitAt);
  });
});
