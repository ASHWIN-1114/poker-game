// Screenshot pass at laptop sizes. Paste into the Playwright MCP tool `browser_run_code_unsafe`
// (filename: e2e/shots.mcp.js). One host tab plus bots, for each table size; at each viewport it saves
// a mid-hand shot and a result shot (banner) to OUT/<players>p-<w>x<h>-<phase>.jpg.
// MODE 'quick' (default, end of a visual task, ~3 min): 8 and 12 players at 1280×720 and 1920×1080.
// MODE 'full' (end of a phase or milestone, ~8 min): 3/8/12 players at all five sizes.
// When to run which: docs/plan.md "How we work".
// It also measures the layout on every shot and reports problems: a seat badge overlapping the bottom
// strip (chat, action bar, emotes) or another badge, the strip being bigger than SAFE.actionBar
// (layout/framing.ts), anything off screen, and console errors.
async (page) => {
  const PORT = 5173;
  const BAR = { w: 560, h: 100 }; // SAFE.actionBar in layout/framing.ts (half-width 280)
  const OUT = 'docs/shots/framing';
  const MODE = 'quick';
  const TABLES = MODE === 'full' ? [3, 8, 12] : [8, 12];
  const SIZES = MODE === 'full' ? [[1280, 720], [1366, 768], [1536, 864], [1920, 1080], [1920, 1200]] : [[1280, 720], [1920, 1080]];
  const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const code = () => 'SH' + Array.from({ length: 4 }, () => A[Math.floor(Math.random() * A.length)]).join('');
  const profile = { name: 'Ashwin', avatar: { body: "regular", skin: 2, head: "oval", eyes: "sharp", eyeColor: "#3B2A1E", brows: "bold", mouth: "smirk", extras: "moustache", hair: "side", hairColor: "#1F1A17", hat: "none", outfit: "waistcoat", outfitColor: "#6B2E2A", accentColor: "#C8A15A", accessory: "bowtie" } };

  const browser = page.context().browser();
  for (const c of browser.contexts()) if (c !== page.context()) await c.close();
  await page.goto('about:blank');
  const log = [];

  // Layout problems on the current frame, as short strings. Measured with the camera at home: a push
  // (all-in, river) or a glide moves seats on purpose for a moment (body[data-cam], scene/Scene.tsx).
  const measure = async (pg) => {
    await pg.waitForFunction(() => document.body.dataset.cam === 'home', null, { timeout: 4000, polling: 50 }).catch(() => {});
    return measureNow(pg);
  };
  const measureNow = (pg) => pg.evaluate((BAR) => {
    const out = [];
    const W = innerWidth, H = innerHeight;
    const rect = (el) => el.getBoundingClientRect();
    const hit = (a, b) => a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1;
    const strip = document.querySelector('.bottom-center');
    const sr = strip && rect(strip);
    if (sr && (sr.width > BAR.w + 1 || H - sr.top > BAR.h + 1)) out.push(`strip ${Math.round(sr.width)}x${Math.round(H - sr.top)} > ${BAR.w}x${BAR.h}`);
    const badges = [...document.querySelectorAll('.badge:not(.mine)')].map((b) => ({ r: rect(b), n: b.querySelector('.badge-name')?.textContent }));
    for (const b of badges) {
      if (b.r.left < 0 || b.r.right > W || b.r.top < 0 || b.r.bottom > H) out.push(`${b.n} off screen`);
      if (sr && hit(b.r, sr)) out.push(`${b.n} under the bottom strip`);
      const emo = document.querySelector('.emote-corner');
      if (emo && hit(b.r, rect(emo))) out.push(`${b.n} under the emote button`);
    }
    for (let i = 0; i < badges.length; i++) for (let j = i + 1; j < badges.length; j++) if (hit(badges[i].r, badges[j].r)) out.push(`${badges[i].n} overlaps ${badges[j].n}`);
    // Your hero cards: same maths as heroLayout() in layout/framing.ts (keep in step).
    const cardH = Math.round(Math.min(210, Math.max(120, H * 0.2))), cardW = cardH * 0.17 / 0.238;
    const heroHalf = cardW * 0.36 + cardW / 2 + 12, heroTop = H - BAR.h - 12 - cardH - 26;
    const hero = { left: W / 2 - heroHalf, right: W / 2 + heroHalf, top: heroTop, bottom: H };
    for (const b of badges) if (hit(b.r, hero)) out.push(`${b.n} over your cards`);
    const top = document.querySelector('.topbar');
    if (top) for (const b of badges) if (hit(b.r, rect(top))) out.push(`${b.n} under the top bar`);
    return out;
  }, BAR);

  // Click check/call whenever it's our turn, so hands keep moving.
  const actIfAsked = async (pg) => {
    const deal = pg.locator('.seat-controls .btn.primary', { hasText: 'Deal next hand' }); if (await deal.count()) await deal.first().click().catch(() => {}); // new rooms wait for the host (decision 76)
    const call = pg.locator('.act.check, .act.call');
    if (await call.count()) await call.first().click().catch(() => {});
    // Busted (the script calls everything): rebuy so later shots still show your turn.
    const rebuy = pg.locator('.seat-controls .btn.primary', { hasText: 'Rebuy' });
    if (await rebuy.count()) {
      await rebuy.first().click().catch(() => {});
      await pg.getByRole('button', { name: 'Add chips' }).click().catch(() => {});
    }
  };
  // Wait (acting when asked) until `ok()` is true or time runs out.
  const until = async (pg, ok, ms) => {
    const end = Date.now() + ms;
    while (Date.now() < end) {
      if (await ok()) return true;
      await actIfAsked(pg);
      await pg.waitForTimeout(250);
    }
    return false;
  };

  for (const players of TABLES) {
    const ctx = await browser.newContext({ viewport: { width: SIZES[0][0], height: SIZES[0][1] } });
    const pg = await ctx.newPage();
    const errors = [];
    pg.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 120)); });
    pg.on('pageerror', (e) => errors.push(String(e).slice(0, 120)));
    await pg.addInitScript((prof) => localStorage.setItem('vr:profile', JSON.stringify(prof)), profile);
    await pg.goto(`http://localhost:${PORT}/?room=${code()}`);
    await pg.waitForSelector('.topbar', { timeout: 20000 });
    await pg.waitForTimeout(1500);
    if (players > 9) {
      // Default table has 9 seats: widen it in the host panel first.
      await pg.getByRole('button', { name: 'Host', exact: true }).click();
      await pg.locator('.drawer label.field', { hasText: /^Seats/ }).locator('input').fill(String(players));
      await pg.getByRole('button', { name: 'Apply' }).click();
      await pg.getByRole('button', { name: 'Close' }).first().click();
      await pg.waitForTimeout(1200);
    }
    const btns = pg.locator('.sit-btn');
    const n = await btns.count();
    for (let i = 0; i < n; i++) {
      const b = await btns.nth(i).boundingBox();
      if (b && b.y > 70 && b.y < SIZES[0][1] - 40 && b.x > 0 && b.x < SIZES[0][0] - 40) { await btns.nth(i).click(); break; }
    }
    await pg.getByRole('button', { name: 'Sit down' }).click();
    await pg.waitForTimeout(600);
    for (let i = 1; i < players; i++) {
      await pg.getByRole('button', { name: 'Add bot' }).first().click();
      await pg.waitForTimeout(250);
    }
    await pg.getByRole('button', { name: 'Start game' }).first().click();

    for (const [w, h] of SIZES) {
      await pg.setViewportSize({ width: w, height: h });
      const name = `${OUT}/${players}p-${w}x${h}`;
      // Mid-hand: wait for a fresh hand to reach the flop or later.
      await until(pg, async () => !(await pg.locator('.banner').count()), 15000);
      const board = await until(pg, async () => (await pg.locator('.banner').count()) === 0 && (await pg.evaluate(() => document.title)).length > 0 && (await pg.locator('.act').count()) > 0, 20000);
      await pg.waitForTimeout(600);
      await pg.screenshot({ path: `${name}-hand.jpg`, type: 'jpeg', quality: 72 });
      const issues = await measure(pg);
      const banner = await until(pg, async () => (await pg.locator('.banner').count()) > 0, 45000);
      // Let the banner's entrance finish (it can start late when frames are slow), then shoot.
      await pg.waitForFunction(() => +getComputedStyle(document.querySelector('.banner') ?? document.body).opacity > 0.95, null, { timeout: 2000, polling: 50 }).catch(() => {});
      await pg.screenshot({ path: `${name}-result.jpg`, type: 'jpeg', quality: 72 });
      issues.push(...(await measure(pg)));
      log.push(`${players}p ${w}x${h}: hand ${board ? 'ok' : 'timeout'}, result ${banner ? 'ok' : 'timeout'}` + (issues.length ? `; LAYOUT: ${[...new Set(issues)].join(', ')}` : '; layout ok'));
    }
    if (errors.length) log.push(`${players}p console errors: ${[...new Set(errors)].join(' | ')}`);
    await ctx.close();
  }
  return log.join('\n');
}
