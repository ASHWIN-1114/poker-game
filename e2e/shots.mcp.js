// Screenshot pass at laptop sizes (plan.md task 2.7 grows this). Paste into the Playwright MCP tool
// `browser_run_code_unsafe` (filename: e2e/shots.mcp.js). One host tab plus bots, for each table
// size in TABLES; at each viewport it saves a mid-hand shot (board out, your turn or waiting) and a
// result shot (banner) to OUT/<players>p-<w>x<h>-<phase>.jpg. Set PORT and OUT at the top.
async (page) => {
  const PORT = 5173;
  const OUT = 'docs/shots/framing';
  const TABLES = [3, 8, 15];
  const SIZES = [[1280, 720], [1366, 768], [1536, 864], [1920, 1080], [1920, 1200]];
  const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const code = () => 'SH' + Array.from({ length: 4 }, () => A[Math.floor(Math.random() * A.length)]).join('');
  const profile = { name: 'Ashwin', avatar: { body: "regular", skin: 2, head: "oval", eyes: "sharp", eyeColor: "#3B2A1E", brows: "bold", mouth: "smirk", extras: "moustache", hair: "side", hairColor: "#1F1A17", hat: "none", outfit: "waistcoat", outfitColor: "#6B2E2A", accentColor: "#C8A15A", accessory: "bowtie" } };

  const browser = page.context().browser();
  for (const c of browser.contexts()) if (c !== page.context()) await c.close();
  await page.goto('about:blank');
  const log = [];

  // Click check/call whenever it's our turn, so hands keep moving.
  const actIfAsked = async (pg) => {
    const call = pg.locator('.act.check, .act.call');
    if (await call.count()) await call.first().click().catch(() => {});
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
    await pg.addInitScript((prof) => localStorage.setItem('vr:profile', JSON.stringify(prof)), profile);
    await pg.goto(`http://localhost:${PORT}/?room=${code()}`);
    await pg.waitForSelector('.topbar', { timeout: 20000 });
    await pg.waitForTimeout(1500);
    if (players > 9) {
      // Default table has 9 seats: widen it in the host panel first.
      await pg.getByRole('button', { name: 'Host', exact: true }).click();
      await pg.getByLabel('Seats', { exact: true }).fill(String(players));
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
      const banner = await until(pg, async () => (await pg.locator('.banner').count()) > 0, 45000);
      await pg.waitForTimeout(500);
      await pg.screenshot({ path: `${name}-result.jpg`, type: 'jpeg', quality: 72 });
      log.push(`${players}p ${w}x${h}: hand ${board ? 'ok' : 'timeout'}, result ${banner ? 'ok' : 'timeout'}`);
    }
    await ctx.close();
  }
  return log.join('\n');
}
