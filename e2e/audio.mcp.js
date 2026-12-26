// Sound check (plan 3.2–3.5). Paste into the Playwright MCP tool `browser_run_code_unsafe`
// (filename: e2e/audio.mcp.js). One tab at 1280×720: first click unlocks audio; plays a few hands with
// 2 bots; reports which sound files loaded (and their HTTP status), console errors, the Sound menu
// (screenshot OUT/sound-menu.jpg: Mute, Effects, Music), that the mix is remembered after a reload,
// and that only the two sprites (sfx.*, emotes.*) are ever downloaded: no background loop. It can't judge how
// things *sound*: that's your listening pass (plan 3.5).
async (page) => {
  const PORT = 5173;
  const OUT = 'docs/shots/audio';
  const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const url = `http://localhost:${PORT}/?room=AU${Array.from({ length: 4 }, () => A[Math.floor(Math.random() * A.length)]).join('')}`;
  const profile = { name: 'Ashwin', avatar: { body: "regular", skin: 2, head: "oval", eyes: "sharp", eyeColor: "#3B2A1E", brows: "bold", mouth: "smirk", extras: "moustache", hair: "side", hairColor: "#1F1A17", hat: "none", outfit: "waistcoat", outfitColor: "#6B2E2A", accentColor: "#C8A15A", accessory: "bowtie" } };
  const browser = page.context().browser();
  for (const c of browser.contexts()) if (c !== page.context()) await c.close();
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  const pg = await ctx.newPage();
  const errors = [];
  const loaded = [];
  pg.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 120)); });
  pg.on('pageerror', (e) => errors.push(String(e).slice(0, 120)));
  pg.on('response', (r) => { if (r.url().includes('/assets/sfx/')) loaded.push(`${r.url().split('/').pop()} ${r.status()}`); });
  await ctx.addInitScript((prof) => localStorage.setItem('vr:profile', JSON.stringify(prof)), profile);
  const log = [];

  await pg.goto(url);
  await pg.waitForSelector('.topbar', { timeout: 20000 });
  await pg.waitForTimeout(1000);
  log.push(`before any click: ${loaded.length ? loaded.join(', ') : 'no sound files requested (good)'}`);
  const btns = pg.locator('.sit-btn');
  for (let i = 0; i < (await btns.count()); i++) {
    const b = await btns.nth(i).boundingBox();
    if (b && b.y > 70 && b.y < 680 && b.x > 0 && b.x < 1240) { await btns.nth(i).click(); break; } // also unlocks audio
  }
  await pg.getByRole('button', { name: 'Sit down' }).click();
  for (let i = 0; i < 2; i++) { await pg.getByRole('button', { name: 'Add bot' }).first().click(); await pg.waitForTimeout(150); }
  await pg.getByRole('button', { name: 'Start game' }).first().click();
  const end = Date.now() + 20000;
  while (Date.now() < end) {
    const deal = pg.locator('.seat-controls .btn.primary', { hasText: 'Deal next hand' }); if (await deal.count()) await deal.first().click().catch(() => {}); // new rooms wait for the host (decision 76)
    const act = pg.locator('.act.call, .act.check');
    if (await act.count()) await act.first().click().catch(() => {});
    await pg.waitForTimeout(300);
  }
  log.push(`after playing: ${[...new Set(loaded)].join(', ')}`);

  // Sound menu: open, screenshot, turn music off.
  await pg.getByRole('button', { name: 'Sound' }).click();
  await pg.waitForTimeout(300);
  log.push(`sound menu sliders: ${(await pg.locator(".sound-pop input[type=range]").evaluateAll((els) => els.map((e) => e.getAttribute("aria-label")))).join(", ")}`);
  await pg.screenshot({ path: `${OUT}/sound-menu.jpg`, type: 'jpeg', quality: 80 });
  await pg.getByLabel('Music volume').fill('0');
  await pg.getByLabel('Effects volume').fill('0.6');
  const saved = await pg.evaluate(() => localStorage.getItem('vr:mix'));
  log.push(`saved mix: ${saved}`);

  // Reload: the mix is remembered.
  loaded.length = 0;
  await pg.reload();
  await pg.waitForSelector('.topbar', { timeout: 20000 });
  await pg.locator('.scene').click({ position: { x: 640, y: 400 } }).catch(() => {});
  await pg.waitForTimeout(2500);
  await pg.getByRole('button', { name: 'Sound' }).click();
  const music = await pg.getByLabel('Music volume').inputValue();
  const effects = await pg.getByLabel('Effects volume').inputValue();
  log.push(`after reload: music slider ${music}, effects slider ${effects}; files: ${[...new Set(loaded)].join(', ') || 'none'}`);
  const extra = [...new Set(loaded)].filter((l) => !l.startsWith('sfx.'));
  log.push(extra.length ? `PROBLEM: files other than the sprite: ${extra.join(", ")}` : 'only the sprite was downloaded (good)');
  log.push(errors.length ? `console errors: ${[...new Set(errors)].join(' | ')}` : 'console errors: none');
  await ctx.close();
  return log.join('\n');
}
