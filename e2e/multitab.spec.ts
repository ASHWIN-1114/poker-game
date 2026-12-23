// Three players in one room, each in their own browser context (port of multitab.mcp.js, S17).
// Ashwin hosts, Priya raises once per hand, everyone else checks or calls, for two hands.
// Checks: every state frame a player receives mid-hand carries hole cards for their own seat only;
// at each result banner every player's screenshot shows a rendered table (not black or blank);
// no console errors. Screenshots are attached to the report (playwright-report/).
import { expect, test, type Browser, type Page } from "@playwright/test";

const ALPHA = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const room = () => "E2E" + Array.from({ length: 3 }, () => ALPHA[Math.floor(Math.random() * ALPHA.length)]).join("");

// The server refuses two identical (hidden) avatars ("look taken"), so each player has their own.
const PEOPLE = [
  { name: "Ashwin", avatar: { body: "regular", skin: 2, head: "oval", eyes: "sharp", eyeColor: "#3B2A1E", brows: "bold", mouth: "smirk", extras: "moustache", hair: "side", hairColor: "#1F1A17", hat: "none", outfit: "waistcoat", outfitColor: "#6B2E2A", accentColor: "#C8A15A", accessory: "bowtie" } },
  { name: "Priya", avatar: { body: "slim", skin: 0, head: "round", eyes: "round", eyeColor: "#4B6A8C", brows: "raised", mouth: "smile", extras: "freckles", hair: "curly", hairColor: "#B44A2A", hat: "cap", outfit: "hoodie", outfitColor: "#2F4A6B", accentColor: "#F1E6D0", accessory: "none" } },
  { name: "Marco", avatar: { body: "broad", skin: 3, head: "square", eyes: "sleepy", eyeColor: "#7A5A3A", brows: "bold", mouth: "smirk", extras: "moustache", hair: "side", hairColor: "#6A4A2E", hat: "cowboy", outfit: "waistcoat", outfitColor: "#8A6A3A", accentColor: "#6B2E2A", accessory: "none" } },
];

interface Player {
  name: string;
  page: Page;
  errors: string[];
  /** Hole cards of another seat seen while a hand was still running. */
  leaks: string[];
  /** Times this player's own hole cards arrived mid-hand (proves the frame check is reading real data). */
  ownCards: number;
}

type Frame = { t: string; you?: string | null; seats?: (string | null)[]; hand?: { complete: boolean; players: { seat: number; hole: string[] | null }[] } | null };

async function join(browser: Browser, url: string, person: (typeof PEOPLE)[number]): Promise<Player> {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await ctx.newPage();
  const p: Player = { name: person.name, page, errors: [], leaks: [], ownCards: 0 };
  page.on("console", (m) => m.type() === "error" && p.errors.push(m.text().slice(0, 160)));
  page.on("pageerror", (e) => p.errors.push(String(e).slice(0, 160)));
  page.on("websocket", (ws) =>
    ws.on("framereceived", ({ payload }) => {
      if (typeof payload !== "string" || !payload.includes('"hand"')) return;
      let msg: { t: string; view?: Frame };
      try {
        msg = JSON.parse(payload);
      } catch {
        return;
      }
      const v = msg.view;
      if (msg.t !== "state" || !v?.hand || v.hand.complete) return;
      const mySeat = v.you ? (v.seats ?? []).indexOf(v.you) : -1;
      for (const pl of v.hand.players) {
        if (!pl.hole) continue;
        if (pl.seat === mySeat) p.ownCards++;
        else p.leaks.push(`seat ${pl.seat}: ${pl.hole.join(" ")}`);
      }
    }),
  );
  await page.addInitScript((prof) => localStorage.setItem("vr:profile", JSON.stringify(prof)), person);
  await page.goto(url);
  await page.waitForSelector(".topbar", { timeout: 60_000 }); // slow under SwiftShader while other tabs render
  await expect(page.locator(".loading")).toHaveCount(0, { timeout: 60_000 });
  // The button pulses, so Playwright never sees it "stable": click through that.
  await page.getByRole("button", { name: "Take a seat" }).click({ force: true });
  await expect(page.locator(".sit-down")).toHaveCount(0, { timeout: 10_000 });
  return p;
}

/** Brightness spread of a screenshot, measured in the page: a black or blank canvas has almost none. */
async function contrast(page: Page, png: Buffer): Promise<number> {
  return page.evaluate(async (b64) => {
    const img = new Image();
    img.src = "data:image/png;base64," + b64;
    await img.decode();
    const c = document.createElement("canvas");
    c.width = 160;
    c.height = 100;
    const g = c.getContext("2d")!;
    g.drawImage(img, 0, 0, c.width, c.height);
    const d = g.getImageData(0, 0, c.width, c.height).data;
    let sum = 0;
    let sq = 0;
    const n = d.length / 4;
    for (let i = 0; i < d.length; i += 4) {
      const y = 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2];
      sum += y;
      sq += y * y;
    }
    const mean = sum / n;
    return Math.sqrt(sq / n - mean * mean);
  }, png.toString("base64"));
}

test("three players: private hole cards, two hands to a result", async ({ browser }, info) => {
  const url = `/?room=${room()}`;
  const players: Player[] = [];
  for (const person of PEOPLE) players.push(await join(browser, url, person));
  const [host] = players;

  await host.page.getByRole("button", { name: "Start game" }).first().click();

  let raised = false;
  let results = 0;
  // The host deals only after every player's screen has shown the result: the slow software renderer
  // otherwise skips a banner when the next hand comes quickly (e.g. a fold-out with no board to finish).
  let mayDeal = false;
  const deadline = Date.now() + 180_000;
  while (results < 2 && Date.now() < deadline) {
    await host.page.waitForTimeout(350);
    for (const [i, { page }] of players.entries()) {
      const deal = page.locator(".seat-controls .btn.primary", { hasText: "Deal next hand" }); // new rooms wait for the host (decision 76)
      if (mayDeal && (await deal.count())) {
        await deal.first().click().catch(() => {});
        mayDeal = false;
      }
      const call = page.locator(".act.check, .act.call");
      if (!(await call.count())) continue;
      const raise = page.locator(".act.raise");
      if (i === 1 && !raised && (await raise.count())) {
        await raise.click().catch(() => {});
        raised = true;
      } else await call.first().click().catch(() => {});
    }
    if (await host.page.locator(".banner").count()) {
      await host.page.waitForTimeout(400);
      const text = (await host.page.locator(".banner").allInnerTexts()).join(" ").replace(/\s+/g, " ");
      for (const p of players) {
        // Each client plays the show at its own pace (slow under SwiftShader): wait for its own banner.
        await expect(p.page.locator(".banner"), `${p.name} never showed the result`).not.toHaveCount(0, { timeout: 15_000 });
        const png = await p.page.screenshot();
        await info.attach(`hand${results + 1}-${p.name}.png`, { body: png, contentType: "image/png" });
        expect(await contrast(p.page, png), `${p.name}'s screen at result ${results + 1} looks blank`).toBeGreaterThan(12);
      }
      info.annotations.push({ type: "result", description: `hand ${results + 1}: ${text}` });
      results++;
      raised = false;
      mayDeal = true;
      await expect(host.page.locator(".banner")).toHaveCount(0, { timeout: 20_000 });
    }
  }

  expect(results, "hands that reached a result banner").toBe(2);
  for (const p of players) {
    expect(p.leaks, `${p.name} received other players' hole cards mid-hand`).toEqual([]);
    expect(p.ownCards, `${p.name} never received their own hole cards`).toBeGreaterThan(0);
    expect(p.errors, `${p.name} console errors`).toEqual([]);
  }
  for (const p of players) await p.page.context().close();
});
