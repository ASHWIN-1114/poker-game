// Keeps the layers apart, so editing the UI can't break the game logic, and editing animation can't
// break the network or the rules. If this fails, move the shared thing into src/shared/ instead of
// adding the import. The rules are explained in docs/runbook.md ("How the code is layered").
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";

const ROOT = join(__dirname, "..", "..", "..");
const CLIENT = join(ROOT, "apps", "client", "src");

/** For each client folder: which other client folders it may import from. */
const ALLOWED: Record<string, string[]> = {
  shared: [],
  audio: [],
  net: [],
  anim: [], // pure motion maths (springs, tweens)
  layout: [], // pure table geometry + camera fit
  state: ["net", "shared"],
  director: ["state", "audio", "shared"],
  scene: ["state", "audio", "shared", "anim", "layout"],
  hud: ["state", "audio", "shared", "layout"],
  lobby: ["state", "audio", "shared", "scene"], // the character creator previews scene/characters/Character
};
/** Folders that must stay free of React and three.js (pure logic). */
const PURE = ["director", "shared/format.ts", "shared/nav.ts", "shared/emotes.ts", "shared/chips.ts", "audio/mixer.ts"];
/** Folders that may use three.js maths but never React or R3F (no rendering, no components). */
const NO_REACT = ["anim", "layout"];

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? files(p) : /\.(ts|tsx)$/.test(f) ? [p] : [];
  });
}
const importsOf = (file: string) =>
  [...readFileSync(file, "utf8").matchAll(/^\s*(?:import|export)[^"']*?from\s+["']([^"']+)["']/gm)].map((m) => m[1]);
const folderOf = (rel: string) => rel.split(/[\\/]/)[0];

describe("client layers", () => {
  const all = files(CLIENT);

  it("every client file lives in a known folder (or is main.tsx)", () => {
    for (const f of all) {
      const rel = relative(CLIENT, f);
      if (rel === "main.tsx" || rel.endsWith(".d.ts")) continue;
      expect(Object.keys(ALLOWED), rel).toContain(folderOf(rel));
    }
  });

  it("folders only import from the folders they are allowed to", () => {
    const bad: string[] = [];
    for (const f of all) {
      const rel = relative(CLIENT, f);
      const from = folderOf(rel);
      if (!(from in ALLOWED)) continue;
      for (const spec of importsOf(f)) {
        if (!spec.startsWith(".")) continue;
        const target = relative(CLIENT, join(f, "..", spec));
        const to = folderOf(target);
        if (to === from || target.startsWith("..")) continue;
        if (!ALLOWED[from].includes(to)) bad.push(`${rel} -> ${target}`);
      }
    }
    expect(bad).toEqual([]);
  });

  it("director and shared helpers stay pure (no React, no three.js, no store writes from outside)", () => {
    const bad: string[] = [];
    for (const f of all) {
      const rel = relative(CLIENT, f).replace(/\\/g, "/");
      if (!PURE.some((p) => rel.startsWith(p))) continue;
      if (rel === "director/director.ts") continue; // the runner is the one place that touches the store
      for (const spec of importsOf(f)) if (/^(react|three|@react-three)/.test(spec) || /state\/store/.test(spec)) bad.push(`${rel} -> ${spec}`);
    }
    expect(bad).toEqual([]);
  });

  it("anim and layout stay free of React and R3F (maths only)", () => {
    const bad: string[] = [];
    for (const f of all) {
      const rel = relative(CLIENT, f).replace(/\\/g, "/");
      if (!NO_REACT.includes(folderOf(rel))) continue;
      for (const spec of importsOf(f)) if (/^(react|@react-three)/.test(spec) || f.endsWith(".tsx")) bad.push(`${rel} -> ${spec}`);
    }
    expect(bad).toEqual([]);
  });

  it("only the director writes the stage", () => {
    const bad = all
      .filter((f) => !relative(CLIENT, f).replace(/\\/g, "/").startsWith("director/"))
      .filter((f) => /useStage\.setState/.test(readFileSync(f, "utf8")))
      .map((f) => relative(CLIENT, f));
    expect(bad).toEqual([]);
  });

  it("3D labels go through scene/Label.tsx, never drei's Html directly (plan 2.5)", () => {
    const bad = all
      .filter((f) => relative(CLIENT, f).replace(/\\/g, "/") !== "scene/Label.tsx")
      .filter((f) => /import\s*\{[^}]*\bHtml\b[^}]*\}\s*from\s*["']@react-three\/drei["']/.test(readFileSync(f, "utf8")))
      .map((f) => relative(CLIENT, f));
    expect(bad).toEqual([]);
  });
});

describe("package layers", () => {
  it("the rules engine imports nothing outside itself", () => {
    const bad: string[] = [];
    for (const f of files(join(ROOT, "packages", "engine", "src"))) {
      for (const spec of importsOf(f)) if (!spec.startsWith("./")) bad.push(`${relative(ROOT, f)} -> ${spec}`);
    }
    expect(bad).toEqual([]);
  });

  it("protocol depends only on the engine and zod", () => {
    const bad: string[] = [];
    for (const f of files(join(ROOT, "packages", "protocol", "src"))) {
      for (const spec of importsOf(f)) if (!spec.startsWith("./") && spec !== "@poker/engine" && spec !== "zod") bad.push(`${relative(ROOT, f)} -> ${spec}`);
    }
    expect(bad).toEqual([]);
  });

  it("the client never imports server code", () => {
    const bad = files(CLIENT).filter((f) => importsOf(f).some((s) => s.includes("apps/server") || s.startsWith("@poker/server")));
    expect(bad).toEqual([]);
  });
});
