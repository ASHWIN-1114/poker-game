// Side-pot check (plan 2.4). Paste into the Playwright MCP tool `browser_run_code_unsafe`
// (filename: e2e/sidepots.mcp.js). One host tab plus 3 short-stacked bots (8, 14, 30 chips), so
// raising every turn forces several all-ins and side pots. At each size it saves
// OUT/sidepots-<w>x<h>.jpg once 2+ side-pot pills show, and reports: pills overlapping each other,
// pill totals that don't add up to the pot label, and console errors.
async (page) => {
  const PORT = 5173;
  const OUT = 'docs/shots/chips';
  const SIZES = [[1280, 720], [1366, 768], [1920, 1080]];
  const ONLY = [[1280, 720]]; // the tightest size; set null for all three (only when pot/chip layout changed)
  const ADJUST = [-992, -986, -970];
  const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const code = () => 'SP' + Array.from({ length: 4 }, () => A[Math.floor(Math.random() * A.length)]).join('');
  const profile = { name: 'Ashwin', avatar: { body: "regular", skin: 2, head: "oval", eyes: "sharp", eyeColor: "#3B2A1E", brows: "bold", mouth: "smirk", extras: "moustache", hair: "side", hairColor: "#1F1A17", hat: "none", outfit: "waistcoat", outfitColor: "#6B2E2A", accentColor: "#C8A15A", accessory: "bowtie" } };
  const browser = page.context().browser();
  for (const c of browser.contexts()) if (c !== page.context()) await c.close();
  const log = [];

  for (const [w, h] of ONLY ?? SIZES) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h } });
    const pg = await ctx.newPage();
    const errors = [];
    pg.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 120)); });
    pg.on('pageerror', (e) => errors.push(String(e).slice(0, 120)));
    await pg.addInitScript((prof) => localStorage.setItem('vr:profile', JSON.stringify(prof)), profile);
    await pg.goto(`http://localhost:${PORT}/?room=${code()}`);
    await pg.waitForSelector('.topbar', { timeout: 20000 });
    await pg.waitForTimeout(1200);
    const btns = pg.locator('.sit-btn');
    for (let i = 0; i < (await btns.count()); i++) {
      const b = await btns.nth(i).boundingBox();
      if (b && b.y > 70 && b.y < h - 40 && b.x > 0 && b.x < w - 40) { await btns.nth(i).click(); break; }
    }
    await pg.getByRole('button', { name: 'Sit down' }).click();
    await pg.waitForTimeout(500);
    for (let i = 0; i < 3; i++) { await pg.getByRole('button', { name: 'Add bot' }).first().click(); await pg.waitForTimeout(250); }
    // Short-stack the bots from the host panel (again after every hand: they bust fast).
    const TARGET = ADJUST.map((d) => 1000 + d);
    const shortStack = async () => {
      if (!(await pg.locator('.player-row').count())) {
        await pg.getByRole('button', { name: 'Host', exact: true }).click().catch(() => {});
        await pg.waitForTimeout(400);
      }
      const rows = pg.locator('.player-row').filter({ has: pg.locator('.adjust') }).filter({ hasNotText: 'Ashwin' });
      for (let i = 0; i < Math.min(3, await rows.count()); i++) {
        const text = (await rows.nth(i).locator('.pname-meta').textContent()) ?? '';
        const stack = Number((text.match(/([\d,]+)\s*$/) || ['', '0'])[1].replace(/,/g, ''));
        if (stack === TARGET[i]) continue;
        await rows.nth(i).locator('input').fill(String(TARGET[i] - stack));
        await rows.nth(i).getByRole('button', { name: 'Adjust' }).click();
        await pg.waitForTimeout(150);
      }
      await pg.getByRole('button', { name: 'Close' }).first().click().catch(() => {});
    };
    await shortStack();
    await pg.getByRole('button', { name: 'Host', exact: true }).click();
    await pg.waitForTimeout(300);
    await pg.getByRole('button', { name: 'Start game' }).first().click();
    await pg.getByRole('button', { name: 'Close' }).first().click().catch(() => {});

    let found = false;
    let sawBanner = false;
    let clash = 0;
    const end = Date.now() + 90000;
    while (Date.now() < end && !found) {
      // Prefer 3+ piles (the crowded case); settle for 2 in the last 20 s.
      const pills = await pg.locator('.side-pot-pill').count();
      if (pills >= 3 || (pills >= 2 && end - Date.now() < 20000)) { found = true; break; }
      // Hand over (result banner): reset the bots' stacks before the next deal.
      const banner = (await pg.locator('.banner').count()) > 0;
      if (banner && (await pg.locator('.act').count())) clash++; // plan 2.5: result banner over your turn
      if (banner && !sawBanner) await shortStack();
      sawBanner = banner;
      const deal = pg.locator('.seat-controls .btn.primary', { hasText: 'Deal next hand' }); if (await deal.count()) await deal.first().click().catch(() => {}); // new rooms wait for the host (decision 76)
      const act = pg.locator('.act.raise, .act.allin, .act.call, .act.check');
      if (await act.count()) await act.first().click().catch(() => {});
      const rebuy = pg.locator('.seat-controls .btn.primary', { hasText: 'Rebuy' });
      if (await rebuy.count()) { await rebuy.first().click().catch(() => {}); await pg.getByRole('button', { name: 'Add chips' }).click().catch(() => {}); }
      await pg.waitForTimeout(250);
    }
    if (!found) { log.push(`${w}x${h}: no side pots within 90 s; banner over your turn: ${clash ? clash + ' samples' : 'never'}`); await ctx.close(); continue; }
    await pg.waitForTimeout(1500); // let chips land and the labels settle
    await pg.screenshot({ path: `${OUT}/sidepots-${w}x${h}.jpg`, type: 'jpeg', quality: 80 });
    const res = await pg.evaluate(() => {
      const pills = [...document.querySelectorAll('.side-pot-pill')].map((p) => ({ r: p.getBoundingClientRect(), t: p.textContent }));
      const hit = (a, b) => a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1;
      const out = [];
      for (let i = 0; i < pills.length; i++) for (let j = i + 1; j < pills.length; j++) if (hit(pills[i].r, pills[j].r)) out.push(`"${pills[i].t}" overlaps "${pills[j].t}"`);
      const num = (s) => Number((s.match(/[\d,]+(?!.*\d)/) || ['0'])[0].replace(/,/g, ''));
      const sum = pills.reduce((a, p) => a + num(p.t), 0);
      const pot = document.querySelector('.pot-label')?.textContent ?? '';
      return { pills: pills.map((p) => p.t), sum, pot, out };
    });
    log.push(`${w}x${h}: ${res.pills.join(' | ')} = ${res.sum}; label "${res.pot}"${res.out.length ? '; ' + res.out.join('; ') : '; no overlaps'}; banner over your turn: ${clash ? clash + ' samples' : 'never'}${errors.length ? '; errors: ' + [...new Set(errors)].join(' / ') : ''}`);
    await ctx.close();
  }
  return log.join('\n');
}
