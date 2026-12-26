// HUD panels check (plan 2.6). Paste into the Playwright MCP tool `browser_run_code_unsafe`
// (filename: e2e/hud.mcp.js). One host tab at one size (default 1280×720, the tightest). Saves
// OUT/hud-<w>x<h>-<n>-<what>.jpg for: buy-in dialog, host panel (top, scrolled, during your turn),
// ledger, a 12-player betting round, and a toast (a guest joins) while the panel is open. Reports panels that leave the screen or overlap the top bar, the bottom
// strip or each other, bet pills on the Pot label, and console errors.
async (page) => {
  const PORT = 5173;
  const OUT = 'docs/shots/hud';
  const [W, H] = [1280, 720];
  const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const code = () => 'HD' + Array.from({ length: 4 }, () => A[Math.floor(Math.random() * A.length)]).join('');
  const profile = { name: 'Ashwin', avatar: { body: "regular", skin: 2, head: "oval", eyes: "sharp", eyeColor: "#3B2A1E", brows: "bold", mouth: "smirk", extras: "moustache", hair: "side", hairColor: "#1F1A17", hat: "none", outfit: "waistcoat", outfitColor: "#6B2E2A", accentColor: "#C8A15A", accessory: "bowtie" } };
  const browser = page.context().browser();
  for (const c of browser.contexts()) if (c !== page.context()) await c.close();
  const ctx = await browser.newContext({ viewport: { width: W, height: H } });
  const pg = await ctx.newPage();
  const errors = [];
  pg.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 120)); });
  pg.on('pageerror', (e) => errors.push(String(e).slice(0, 120)));
  const log = [];
  let n = 0;

  // Overlaps of the named panel with screen edges, the top bar and the bottom strip.
  const check = async (what, sel) => {
    const issues = await pg.evaluate((sel) => {
      const out = [];
      const r = (el) => el && el.getBoundingClientRect();
      const hit = (a, b) => a && b && a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1;
      const panel = r(document.querySelector(sel));
      if (!panel) return [`${sel} not found`];
      if (panel.left < 0 || panel.top < 0 || panel.right > innerWidth || panel.bottom > innerHeight) out.push('off screen');
      if (hit(panel, r(document.querySelector('.topbar')))) out.push('over the top bar');
      for (const b of document.querySelectorAll('.bottom-center .dock-btn, .bottom-center .act, .bottom-center .pre-btn, .bottom-center .action-bar'))
        if (hit(panel, r(b))) { out.push(`over the bottom strip (${b.className.split(' ')[0]})`); break; }
      return out;
    }, sel);
    return issues;
  };
  const shot = async (what, sel) => {
    await pg.waitForTimeout(450); // let slide-in animations finish
    await pg.screenshot({ path: `${OUT}/hud-${W}x${H}-${++n}-${what}.jpg`, type: 'jpeg', quality: 78 });
    const issues = sel ? await check(what, sel) : [];
    log.push(`${what}: ${issues.length ? issues.join('; ') : 'ok'}`);
  };

  await pg.addInitScript((prof) => localStorage.setItem('vr:profile', JSON.stringify(prof)), profile);
  await pg.goto(`http://localhost:${PORT}/?room=${code()}`);
  await pg.waitForSelector('.topbar', { timeout: 20000 });
  await pg.waitForTimeout(1200);

  // 1. Buy-in dialog.
  const btns = pg.locator('.sit-btn');
  for (let i = 0; i < (await btns.count()); i++) {
    const b = await btns.nth(i).boundingBox();
    if (b && b.y > 70 && b.y < H - 40 && b.x > 0 && b.x < W - 40) { await btns.nth(i).click(); break; }
  }
  await shot('buyin', '.modal');
  await pg.getByRole('button', { name: 'Sit down' }).click();
  await pg.waitForTimeout(500);

  // 2. Host panel: 12 seats and the ledger on; then a toast when a bot sits.
  await pg.getByRole('button', { name: 'Host', exact: true }).click();
  await shot('host-top', '.drawer');
  await pg.locator('.drawer label.field', { hasText: /^Seats/ }).locator('input').fill('12');
  await pg.getByLabel('Ledger (who owes whom)').check();
  await pg.locator('.drawer-body').evaluate((el) => el.scrollTo(0, el.scrollHeight));
  await shot('host-scrolled', '.drawer');
  await pg.getByRole('button', { name: 'Apply' }).click();
  await pg.waitForTimeout(600);
  for (let i = 0; i < 11; i++) { await pg.locator('.drawer').getByRole('button', { name: 'Add bot' }).click(); await pg.waitForTimeout(120); }
  await pg.getByRole('button', { name: 'Close' }).first().click();

  // 3. Ledger.
  await pg.getByRole('button', { name: 'Ledger', exact: true }).click();
  await shot('ledger', '.drawer.ledger');
  await pg.getByRole('button', { name: 'Close' }).first().click();

  // 4. A 12-player betting round: bet pills vs the Pot label.
  await pg.getByRole('button', { name: 'Start game' }).first().click();
  let pills = 0;
  const end = Date.now() + 40000;
  while (Date.now() < end) {
    pills = await pg.locator('.bet-pill').count();
    if (pills >= 5 && (await pg.locator('.pot-label').count())) break;
    const deal = pg.locator('.seat-controls .btn.primary', { hasText: 'Deal next hand' }); if (await deal.count()) await deal.first().click().catch(() => {}); // new rooms wait for the host (decision 76)
    const call = pg.locator('.act.call, .act.check');
    if (await call.count()) await call.first().click().catch(() => {});
    await pg.waitForTimeout(250);
  }
  await pg.waitForTimeout(500);
  const clash = await pg.evaluate(() => {
    const pot = document.querySelector('.pot-label')?.getBoundingClientRect();
    if (!pot) return 'no pot label';
    const hits = [...document.querySelectorAll('.bet-pill')].filter((p) => {
      const b = p.getBoundingClientRect();
      return b.left < pot.right - 1 && pot.left < b.right - 1 && b.top < pot.bottom - 1 && pot.top < b.bottom - 1;
    });
    return hits.length ? `${hits.length} bet pill(s) on the Pot label` : 'ok';
  });
  await pg.screenshot({ path: `${OUT}/hud-${W}x${H}-${++n}-bets12.jpg`, type: 'jpeg', quality: 78 });
  log.push(`bets12 (${pills} pills): ${clash}`);

  // 5. Host panel during your turn (full-width action bar), then a toast while it's open.
  await pg.locator('.act').first().waitFor({ timeout: 40000 }).catch(() => {});
  await pg.getByRole('button', { name: 'Host', exact: true }).click();
  await shot('host-myturn', '.drawer');
  // The guest needs its own look: the server refuses a second identical character ("look taken").
  const guest = await browser.newContext({ viewport: { width: 800, height: 600 } });
  const gp = await guest.newPage();
  await gp.addInitScript((prof) => localStorage.setItem('vr:profile', JSON.stringify({ name: 'Priya', avatar: { ...prof.avatar, hair: 'long', hairColor: '#7A3B1E', outfit: 'sweater', outfitColor: '#2E4A6B', extras: 'none' } })), profile);
  // Keep the host window in front: Chromium on Windows marks covered windows hidden, and the
  // director skips quiet toasts ("X joined") on a hidden page.
  const nav = gp.goto(pg.url());
  await pg.bringToFront();
  await nav;
  await pg.bringToFront();
  const toast = await pg.locator('.toast').first().waitFor({ timeout: 15000 }).then(() => true, () => false);
  if (toast) {
    await shot('toast-over-panel', '.toasts');
    const over = await pg.evaluate(() => {
      const t = document.querySelector('.toasts')?.getBoundingClientRect();
      const head = document.querySelector('.drawer-head')?.getBoundingClientRect();
      return t && head && t.left < head.right && head.left < t.right && t.top < head.bottom && head.top < t.bottom;
    });
    if (over) log[log.length - 1] += '; covers the panel header (title / close button)';
  } else log.push('toast: none appeared when a guest joined');
  await guest.close();

  log.push(errors.length ? `console errors: ${[...new Set(errors)].join(' | ')}` : 'console errors: none');
  await ctx.close();
  return log.join('\n');
}
