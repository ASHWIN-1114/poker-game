// Three players in one room, each in an isolated browser context. Paste into the Playwright MCP
// tool `browser_run_code_unsafe` (filename: e2e/multitab.mcp.js). It seats Ashwin, Priya and Marco,
// starts the game, has Priya raise once per hand and everyone else check/call, and saves a
// screenshot per player at each result banner to .playwright-mcp/multi-<hand>-p<player>.png.
// To be ported to @playwright/test (docs/plan.md task 6.1).
async (page) => {
  const browser = page.context().browser();
  for (const c of browser.contexts()) if (c !== page.context()) await c.close();
  await page.goto('about:blank');
  // Set PORT to wherever the client runs (5173 with `npm run dev`). Each run uses a fresh room code.
  const PORT = 5173;
  const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const URL = `http://localhost:${PORT}/?room=E2E${Array.from({ length: 3 }, () => A[Math.floor(Math.random() * A.length)]).join('')}`;
  const people = [
    { name: 'Ashwin', avatar: { body: "regular", skin: 2, head: "oval", eyes: "sharp", eyeColor: "#3B2A1E", brows: "bold", mouth: "smirk", extras: "moustache", hair: "side", hairColor: "#1F1A17", hat: "none", outfit: "waistcoat", outfitColor: "#6B2E2A", accentColor: "#C8A15A", accessory: "bowtie" } },
    { name: 'Priya', avatar: { body: "slim", skin: 0, head: "round", eyes: "round", eyeColor: "#4B6A8C", brows: "raised", mouth: "smile", extras: "freckles", hair: "curly", hairColor: "#B44A2A", hat: "cap", outfit: "hoodie", outfitColor: "#2F4A6B", accentColor: "#F1E6D0", accessory: "none" } },
    { name: 'Marco', avatar: { body: "broad", skin: 3, head: "square", eyes: "sleepy", eyeColor: "#7A5A3A", brows: "bold", mouth: "smirk", extras: "moustache", hair: "side", hairColor: "#6A4A2E", hat: "cowboy", outfit: "waistcoat", outfitColor: "#8A6A3A", accentColor: "#6B2E2A", accessory: "none" } },
  ];
  const pages = [];
  for (const p of people) {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const pg = await ctx.newPage();
    await pg.addInitScript((prof) => localStorage.setItem('vr:profile', JSON.stringify(prof)), p);
    await pg.goto(URL);
    await pg.waitForSelector('.topbar', { timeout: 60000 }); // slow under SwiftShader while other tabs render
    await pg.waitForTimeout(1500);
    // Take the first free seat button that is on screen.
    const btns = pg.locator('.sit-btn');
    const n = await btns.count();
    for (let i = 0; i < n; i++) {
      const b = await btns.nth(i).boundingBox();
      if (b && b.y > 70 && b.y < 760 && b.x > 0 && b.x < 1240) { await btns.nth(i).click(); break; }
    }
    await pg.getByRole('button', { name: 'Sit down' }).click();
    await pg.waitForTimeout(700);
    pages.push(pg);
  }
  globalThis.__pages = pages;
  await pages[0].getByRole('button', { name: 'Start game' }).first().click();
  const log = [];
  let raised = false;
  let shots = 0;
  for (let t = 0; t < 140 && shots < 2; t++) {
    await pages[0].waitForTimeout(350);
    for (let i = 0; i < pages.length; i++) {
      const pg = pages[i];
      const deal = pg.locator('.seat-controls .btn.primary', { hasText: 'Deal next hand' }); if (await deal.count()) await deal.first().click().catch(() => {}); // new rooms wait for the host (decision 76)
      const raise = pg.locator('.act.raise');
      const call = pg.locator('.act.check, .act.call');
      if (await call.count()) {
        if (i === 1 && !raised && await raise.count()) { await raise.click().catch(() => {}); raised = true; log.push('P1 raise'); }
        else { await call.first().click().catch(() => {}); log.push(`P${i} call/check`); }
      }
    }
    if (await pages[0].locator('.banner').count()) {
      await pages[0].waitForTimeout(400);
      for (let i = 0; i < pages.length; i++) await pages[i].screenshot({ path: `.playwright-mcp/multi-${shots}-p${i}.png` });
      log.push('banner: ' + (await pages[0].locator('.banner').allInnerTexts()).join(' '));
      shots++;
      raised = false;
      await pages[0].waitForTimeout(3500);
    }
  }
  return log.join('\n');
}
