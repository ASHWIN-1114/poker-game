// One command from a source model to an optimised glTF in the game (plan 1.5):
//
//   npm run asset -- <name> [<name> ...]     (no name: every asset in assets.json)
//   npm run asset -- <name> --ktx2           GPU-compressed textures (needs the `ktx` tool on PATH)
//
// For each asset in tools/assets/assets.json:
//   1. fetch the source into tools/assets/.cache/<name>/ (Poly Haven API, or a local file path);
//      characters are built instead: MPFB (mpfb_character.py) or Quaternius + outfit (ubc_outfit.py),
//      then character_export.py retargets the seated clips and exports one skinned glb
//   2. check its licence is allowed and docs/credits.md has its credit line (else stop)
//   3. Blender (tools/blender/prep_prop.py): bake transforms, stand it on the floor, export .glb
//   4. gltf-transform: dedup, prune, weld, flatten + join (fewer draw calls), textures resized and
//      re-encoded (WebP, or KTX2 with --ktx2), meshopt geometry compression
//   5. check the budget (tris, materials, texture size) and write
//      apps/client/public/assets/models/<name>.glb
// The game loads it with scene/Prop.tsx (meshopt decoder, styled placeholder if it fails).
import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { dirname, join as pjoin, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS, KHRMaterialsUnlit } from "@gltf-transform/extensions";
import { dedup, flatten, join, meshopt, prune, resample, textureCompress, weld } from "@gltf-transform/functions";
import { MeshoptDecoder, MeshoptEncoder } from "meshoptimizer";
import sharp from "sharp";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const MANIFEST = pjoin(ROOT, "tools/assets/assets.json");
const CACHE = pjoin(ROOT, "tools/assets/.cache");
const OUT = pjoin(ROOT, "apps/client/public/assets/models");
const CREDITS = pjoin(ROOT, "docs/credits.md");
const BLENDER = process.env.BLENDER || "C:/Program Files/Blender Foundation/Blender 5.3/blender.exe";
const DOWNLOADS = (process.env.POKER_DOWNLOADS || pjoin(process.env.LOCALAPPDATA || "", "poker_game/downloads")).replace(/\\/g, "/");
const PROFILE = (process.env.POKER_BLENDER_PROFILE || pjoin(process.env.LOCALAPPDATA || "", "poker_game/blender")).replace(/\\/g, "/");
const LICENSES = ["CC0", "CC-BY-4.0"]; // art-direction §10.5; CC BY needs its credit line, like every asset

const fail = (msg) => {
  console.error(`asset: ${msg}`);
  process.exit(1);
};

async function fetchTo(url, path) {
  if (existsSync(path)) return;
  const r = await fetch(url, { headers: { "User-Agent": "poker-game-asset-build" } });
  if (!r.ok) fail(`download failed ${r.status}: ${url}`);
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, Buffer.from(await r.arrayBuffer()));
}

/** ${DOWNLOADS} in manifest paths -> the local downloads folder (runbook "Character sources"). */
const expand = (v) => JSON.parse(JSON.stringify(v).replaceAll("${DOWNLOADS}", DOWNLOADS));

function blender(script, args, env = {}) {
  const r = spawnSync(BLENDER, ["-b", ...(env.BLENDER_USER_RESOURCES ? [] : ["--factory-startup"]), "-P", pjoin(ROOT, "tools/blender", script), "--", ...args], { encoding: "utf8", env: { ...process.env, ...env }, maxBuffer: 64 * 2 ** 20 });
  for (const line of (r.stdout + r.stderr).split("\n")) if (/^(prep_prop|mpfb_character|ubc_outfit|character_export|room_corner)|Error|Traceback/.test(line)) console.log("  " + line.trim());
  return r.status === 0;
}

/** Build a rigged character (.blend) with its builder, then retarget clips and export (.glb). */
function character(name, c, exportOpts) {
  const dir = pjoin(CACHE, name);
  mkdirSync(dir, { recursive: true });
  const blend = pjoin(dir, "_built.blend");
  if (c.builder === "mpfb") {
    if (!existsSync(PROFILE)) fail(`MPFB needs the Blender profile at ${PROFILE} (runbook "Character sources")`);
    if (!blender("mpfb_character.py", [resolve(ROOT, c.spec), blend], { BLENDER_USER_RESOURCES: PROFILE })) fail(`${name}: MPFB build failed`);
  } else if (c.builder === "ubc") {
    for (const k of ["body", "hair", "textures"]) if (!existsSync(c[k])) fail(`${name}: missing ${k}: ${c[k]} (runbook "Character sources")`);
    if (!blender("ubc_outfit.py", [c.body, c.hair, c.textures, blend])) fail(`${name}: outfit build failed`);
  } else fail(`${name}: unknown character builder "${c.builder}"`);
  for (const clip of exportOpts.clips ?? []) if (!existsSync(clip.from)) fail(`${name}: clip source missing: ${clip.from}`);
  const optsFile = pjoin(dir, "_export.json");
  writeFileSync(optsFile, JSON.stringify(exportOpts));
  const glb = pjoin(dir, "_exported.glb");
  if (!blender("character_export.py", [blend, glb, optsFile])) fail(`${name}: export failed`);
  return glb;
}

/** Fetch the source files; returns the path of the model file to import. */
async function source(name, src) {
  const dir = pjoin(CACHE, name);
  if (src.polyhaven) {
    const res = src.res || "1k";
    const r = await fetch(`https://api.polyhaven.com/files/${src.polyhaven}`, { headers: { "User-Agent": "poker-game-asset-build" } });
    if (!r.ok) fail(`Poly Haven has no "${src.polyhaven}" (${r.status})`);
    const g = (await r.json()).gltf?.[res]?.gltf;
    if (!g) fail(`Poly Haven "${src.polyhaven}" has no ${res} glTF`);
    const main = pjoin(dir, g.url.split("/").pop());
    await fetchTo(g.url, main);
    for (const [rel, f] of Object.entries(g.include ?? {})) await fetchTo(f.url, pjoin(dir, rel));
    return main;
  }
  if (src.script) fail(`${name}: scripted`);
  if (src.character) fail(`${name}: characters are built, not fetched`);
  if (src.file) {
    const p = resolve(ROOT, src.file);
    if (!existsSync(p)) fail(`${name}: source file not found: ${src.file}`);
    return p;
  }
  fail(`${name}: source needs "polyhaven" or "file"`);
}

function stats(doc) {
  let tris = 0;
  for (const mesh of doc.getRoot().listMeshes())
    for (const prim of mesh.listPrimitives()) {
      const idx = prim.getIndices();
      tris += (idx ? idx.getCount() : prim.getAttribute("POSITION").getCount()) / 3;
    }
  const textures = doc.getRoot().listTextures().map((t) => ({ name: t.getName() || t.getURI(), size: t.getSize() ?? [0, 0], mime: t.getMimeType() }));
  // GPU memory once decoded: RGBA8 + mipmaps (KTX2 stays ~4-8x smaller on the GPU).
  const gpu = textures.reduce((a, t) => a + t.size[0] * t.size[1] * 4 * 1.33, 0);
  const draws = doc.getRoot().listMeshes().reduce((a, m) => a + m.listPrimitives().length, 0);
  return { tris, materials: doc.getRoot().listMaterials().length, textures, gpu, draws };
}

async function build(name, entry, ktx2) {
  console.log(`\n${name}: ${entry.use ?? ""}`);
  if (!LICENSES.includes(entry.license)) fail(`${name}: licence "${entry.license}" is not allowed (${LICENSES.join(", ")})`);
  if (!entry.credit || !readFileSync(CREDITS, "utf8").includes(entry.credit))
    fail(`${name}: add a line to docs/credits.md containing ${JSON.stringify(entry.credit)} first`);

  const isChar = !!entry.source.character;
  if (entry.source.script) console.log("  (scripted build; a full bake can take several minutes)");
  let prepped;
  if (isChar) prepped = character(name, expand(entry.source.character), expand(entry.export ?? {}));
  else if (entry.source.script) {
    // A model made entirely by a Blender script (e.g. the baked room corner).
    prepped = pjoin(CACHE, name, "_scripted.glb");
    mkdirSync(dirname(prepped), { recursive: true });
    if (!blender(entry.source.script, [prepped, ...expand(entry.source.args ?? [])]) || !existsSync(prepped)) fail(`${name}: ${entry.source.script} failed`);
  } else {
    const src = await source(name, entry.source);
    prepped = pjoin(CACHE, name, "_prepped.glb");
    if (!blender("prep_prop.py", [src, prepped, JSON.stringify(entry.prep ?? {})]) || !existsSync(prepped)) fail(`${name}: Blender step failed (set BLENDER= if Blender lives elsewhere)`);
  }

  await MeshoptEncoder.ready;
  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ "meshopt.decoder": MeshoptDecoder, "meshopt.encoder": MeshoptEncoder });
  const doc = await io.read(prepped);
  if (entry.unlit) {
    // Baked lighting: draw the texture as is, no real-time lights (KHR_materials_unlit -> MeshBasicMaterial).
    const unlit = doc.createExtension(KHRMaterialsUnlit);
    for (const m of doc.getRoot().listMaterials()) m.setExtension("KHR_materials_unlit", unlit.createUnlit());
  }
  const b = entry.budget ?? {};
  const size = b.textureSize ?? 1024;
  // Skinned characters keep their node tree (flatten/join would break the skeleton binding).
  await doc.transform(dedup(), prune(), weld(), ...(isChar ? [resample()] : [flatten(), join()]), ...(ktx2 ? [] : [textureCompress({ encoder: sharp, targetFormat: "webp", resize: [size, size], quality: 85 })]));
  mkdirSync(OUT, { recursive: true });
  const out = pjoin(OUT, `${name}.glb`);
  if (ktx2) {
    const tmp = pjoin(CACHE, name, "_joined.glb");
    await io.write(tmp, doc);
    try {
      execFileSync("ktx", ["--version"], { stdio: "ignore" });
    } catch {
      fail("--ktx2 needs the `ktx` tool from KTX-Software 4.4+ on PATH (github.com/KhronosGroup/KTX-Software/releases)");
    }
    execFileSync("npx", ["gltf-transform", "optimize", tmp, out, "--compress", "meshopt", "--texture-compress", "ktx2", "--texture-size", String(size)], { stdio: "inherit", shell: true });
  } else {
    await doc.transform(meshopt({ encoder: MeshoptEncoder, level: "medium" }));
    await io.write(out, doc);
  }

  const s = stats(await io.read(out));
  const kb = (n) => `${Math.round(n / 1024)} KB`;
  console.log(`  ${s.tris} tris, ${s.draws} draw calls, ${s.materials} materials, ${s.textures.length} textures (max ${Math.max(0, ...s.textures.map((t) => Math.max(...t.size)))} px, ~${(s.gpu / 2 ** 20).toFixed(1)} MB on the GPU), file ${kb(statSync(out).size)}`);
  const over = [];
  if (b.tris && s.tris > b.tris) over.push(`${s.tris} tris > ${b.tris}`);
  if (b.materials && s.materials > b.materials) over.push(`${s.materials} materials > ${b.materials}`);
  if (s.textures.some((t) => Math.max(...t.size) > size)) over.push(`a texture is larger than ${size} px`);
  if (over.length) fail(`${name}: over budget: ${over.join("; ")}`);
  console.log(`  -> apps/client/public/assets/models/${name}.glb`);
}

const args = process.argv.slice(2);
const ktx2 = args.includes("--ktx2");
const manifest = JSON.parse(readFileSync(MANIFEST, "utf8"));
delete manifest.$comment;
const names = args.filter((a) => !a.startsWith("--"));
for (const n of names) if (!manifest[n]) fail(`no asset "${n}" in tools/assets/assets.json`);
for (const n of names.length ? names : Object.keys(manifest)) await build(n, manifest[n], ktx2);
