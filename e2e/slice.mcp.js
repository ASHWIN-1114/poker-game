// Vertical slice check (plan 1.6). Paste into the Playwright MCP tool `browser_run_code_unsafe`
// (filename: e2e/slice.mcp.js). Opens `?slice` (game view and `&view=close`) at 1280×720 and
// 1920×1080, waits for the models, lets the characters act for a few seconds, then reports the
// slice's own measurements (fps, draw calls, triangles, texture memory), which model files loaded,
// and console errors; screenshots go to docs/shots/slice/. The test browser has no GPU, so its fps
// is not the laptop's (Y6); draw calls, triangles and texture memory are real.
async (page) => {
  const PORT = 5173;
  const OUT = 'docs/shots/slice';
  const SIZES = [[1280, 720], [1920, 1080]];
  const VIEWS = ['game', 'close'];
  const browser = page.context().browser();
  for (const c of browser.contexts()) if (c !== page.context()) await c.close();
  const log = [];
  for (const [w, h] of SIZES) {
    for (const view of VIEWS) {
      const ctx = await browser.newContext({ viewport: { width: w, height: h } });
      const pg = await ctx.newPage();
      const errors = [];
      const models = new Set();
      pg.on('console', (m) => { if (m.type() === 'error' || (m.type() === 'warning' && /failed to load/.test(m.text()))) errors.push(m.text().slice(0, 160)); });
      pg.on('pageerror', (e) => errors.push(String(e).slice(0, 160)));
      pg.on('response', (r) => { if (r.url().includes('/assets/models/')) models.add(`${r.url().split('/').pop()} ${r.status()}`); });
      await pg.goto(`http://localhost:${PORT}/?slice${view === 'close' ? '&view=close' : ''}`);
      await pg.waitForFunction(() => window.__slice && window.__slice.textures > 10, null, { timeout: 60000 }).catch(() => {});
      await pg.waitForTimeout(view === 'close' ? 9000 : 4000); // let both characters act once
      const stats = await pg.evaluate(() => window.__slice ?? null);
      const file = `${OUT}/slice-${view}-${w}x${h}.jpg`;
      await pg.screenshot({ path: file, type: 'jpeg', quality: 85 });
      log.push(`${w}x${h} ${view}: ${JSON.stringify(stats)} | models: ${[...models].join(', ')} | errors: ${errors.length ? [...new Set(errors)].join(' / ') : 'none'}`);
      await ctx.close();
    }
  }
  return log.join('\n');
}
