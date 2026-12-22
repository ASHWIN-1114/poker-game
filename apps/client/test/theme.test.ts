// Look v5 colours live in one place (art-direction rule 6): scene/theme.ts PALETTE, mirrored as CSS
// variables in styles.css :root. If this fails, add the colour to PALETTE (and :root) and use the token.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";
import { CHIP_COLORS, CHIP_TRIM, PALETTE, rgba } from "../src/scene/theme";

const SRC = join(__dirname, "..", "src");
const css = readFileSync(join(SRC, "styles.css"), "utf8");
const rootStart = css.indexOf(":root {");
const rootEnd = css.indexOf("}", rootStart);
const root = css.slice(rootStart, rootEnd);
const outsideRoot = css.slice(0, rootStart) + css.slice(rootEnd);

const kebab = (k: string) => k.replace(/(?<=[a-z])([A-Z0-9])/g, (m) => "-" + m.toLowerCase());
const channels = (hex: string) => {
  const n = parseInt(hex.slice(1), 16);
  return `${(n >> 16) & 255} ${(n >> 8) & 255} ${n & 255}`;
};
const COLOR_LITERAL = /#[0-9A-Fa-f]{6}\b|#[0-9A-Fa-f]{3}\b|rgba?\(\s*\d/;

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? files(p) : /\.(ts|tsx)$/.test(f) ? [p] : [];
  });
}

describe("theme", () => {
  it("every PALETTE colour is a CSS variable (hex and rgb channels) with the same value", () => {
    for (const [k, hex] of Object.entries(PALETTE)) {
      expect(root, k).toContain(`--${kebab(k)}: ${hex};`);
      expect(root, k).toContain(`--${kebab(k)}-rgb: ${channels(hex)};`);
    }
  });

  it("every colour variable in :root comes from PALETTE (no stray CSS-only colours)", () => {
    const names = new Set(Object.keys(PALETTE).map(kebab));
    const declared = [...root.matchAll(/--([a-z0-9-]+):\s*#/g)].map((m) => m[1]);
    expect(declared.filter((n) => !names.has(n))).toEqual([]);
  });

  it("styles.css has no colour literals outside :root", () => {
    const bad = outsideRoot.split("\n").filter((l) => COLOR_LITERAL.test(l) && !l.trim().startsWith("/*"));
    expect(bad).toEqual([]);
  });

  it("scene/ has no colour literals outside theme.ts", () => {
    const bad: string[] = [];
    for (const f of files(join(SRC, "scene"))) {
      const rel = relative(SRC, f).replace(/\\/g, "/");
      if (rel === "scene/theme.ts") continue;
      readFileSync(f, "utf8")
        .split("\n")
        .forEach((l, i) => COLOR_LITERAL.test(l) && bad.push(`${rel}:${i + 1}`));
    }
    expect(bad).toEqual([]);
  });

  it("only the v5 fonts are used (Fredoka + Inter)", () => {
    const all = [...files(SRC).map((f) => readFileSync(f, "utf8")), css].join("\n");
    expect(all).not.toMatch(/Fraunces|Bricolage|Georgia/);
  });

  it("chips have one colour per value and rgba() keeps the channels", () => {
    expect(CHIP_COLORS).toHaveLength(7);
    expect(new Set(CHIP_COLORS).size).toBe(7);
    expect(CHIP_TRIM).toHaveLength(7);
    // Spots and the value stand out from the chip and the inlay they sit on.
    CHIP_TRIM.forEach((t, i) => {
      expect(t.spot, `chip ${i} spot`).not.toBe(CHIP_COLORS[i]);
      expect(t.value, `chip ${i} value`).not.toBe(t.inlay);
    });
    expect(rgba("#D9A84E", 0.5)).toBe("rgba(217, 168, 78, 0.5)");
  });
});
