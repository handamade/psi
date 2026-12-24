import { test, expect, type Page } from "@playwright/test";
import { deriveTheme, parsePrompt } from "@handamade/psi-tokens/generate";

import { BASE, runAxe } from "./helpers";

/** D209: the page for a wrong address, and the site's own faults. */

/** Open the search, again until the page listens: on a slow machine the network
 * is idle before the header's effects have run, and a first press is lost. */
async function openSearch(page: Page, press: () => Promise<void>) {
  const dialog = page.getByRole("dialog", { name: "Search" });
  await expect(async () => {
    if (!(await dialog.isVisible())) await press();
    await expect(dialog).toBeVisible({ timeout: 1000 });
  }).toPass();
  return dialog;
}

test.describe("a wrong address", () => {
  // At the root and below a folder that exists: both are real mistakes made on the live site.
  for (const path of ["/explore/", "/docs/no-such-page/"]) {
    test(`${path} answers 404 with a page of the site`, async ({ page }) => {
      const response = await page.goto(`${BASE}${path}`, { waitUntil: "networkidle" });
      expect(response!.status()).toBe(404);
      await expect(page).toHaveTitle("Page not found — Psi");
      await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", "noindex");
      await expect(page.getByRole("heading", { level: 1 })).toHaveText("Page not found");
      await expect(page.getByRole("banner")).toBeVisible();
      await expect(page.getByRole("contentinfo")).toBeVisible();
      const main = page.getByRole("main");
      await expect(main.getByRole("link", { name: "Docs" })).toHaveAttribute("href", "/docs/");
      await expect(main.getByRole("link", { name: "Components" })).toHaveAttribute("href", "/docs/components/");
      await expect(page.locator(".site-bottom-bar [aria-current]")).toHaveCount(0);
    });
  }

  test("its search button finds a page, speaks once and gives focus back", async ({ page }) => {
    // What the live region inside the dialog says: the page's own is inert behind it.
    await page.addInitScript(() => {
      const said: string[] = ((window as never as { said: string[] }).said = []);
      new MutationObserver((records) => {
        for (const node of records.flatMap((r) => [...r.addedNodes])) {
          const text = node.textContent ?? "";
          if (/^\d+ results$/.test(text) && node.parentElement?.closest("dialog [aria-live]")) said.push(text);
        }
      }).observe(document, { childList: true, subtree: true });
    });
    await page.goto(`${BASE}/explore/`, { waitUntil: "networkidle" });
    const open = page.getByRole("main").getByRole("button", { name: "Search" });
    await openSearch(page, () => open.click({ timeout: 1000 }));
    await page.getByRole("searchbox", { name: "Search the docs" }).fill("button");
    await expect(page.getByRole("link", { name: /^Button/ }).first()).toBeVisible();
    await expect(page.getByRole("dialog", { name: "Search" }).locator(".search-results")).toHaveCSS("list-style-type", "none");
    await expect.poll(() => page.evaluate(() => (window as never as { said: string[] }).said)).toEqual(["8 results"]);
    await page.keyboard.press("ControlOrMeta+k");
    await expect(page.locator("dialog[open]"), "the shortcut opens no second one").toHaveCount(1);
    await page.keyboard.press("Escape");
    await expect(open).toBeFocused();
    expect(await page.evaluate(() => (window as never as { said: string[] }).said), "said once").toHaveLength(1);
  });

  for (const [width, height] of [[1280, 800], [320, 640]] as const) {
    test(`fits ${width}px with its footer at the bottom, and has no axe violations`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      for (const theme of ["light", "dark"]) {
        await page.addInitScript((t) => localStorage.setItem("psi-theme", t), theme);
        await page.goto(`${BASE}/explore/`, { waitUntil: "networkidle" });
        await expect(page.locator("html")).toHaveAttribute("data-psi-theme", theme);
        const m = await page.evaluate(() => ({
          over: document.documentElement.scrollWidth - document.documentElement.clientWidth,
          under: document.querySelector("footer")!.getBoundingClientRect().bottom - innerHeight,
        }));
        expect(m.over).toBe(0);
        expect(m.under, "no gap below the footer").toBeGreaterThanOrEqual(0);
        expect(await runAxe(page), theme).toEqual([]);
      }
    });
  }

  test.describe("without JavaScript", () => {
    test.use({ javaScriptEnabled: false });
    test("still leads to Docs and Components", async ({ page }) => {
      await page.goto(`${BASE}/explore/`);
      await page.getByRole("main").getByRole("link", { name: "Docs" }).click();
      await expect(page.getByRole("heading", { level: 1 })).toHaveText("Docs");
    });
  });
});

test.describe("the phone bottom bar without JavaScript", () => {
  test.use({ javaScriptEnabled: false, viewport: { width: 375, height: 812 } });
  test("marks the section in the server's HTML", async ({ page }) => {
    const marked = async (path: string) => {
      await page.goto(`${BASE}${path}`);
      return page.locator(".site-bottom-bar [aria-current]").evaluateAll((as) => as.map((a) => `${a.textContent} ${a.getAttribute("aria-current")}`));
    };
    expect(await marked("/")).toEqual([]);
    expect(await marked("/docs/")).toEqual(["Docs page"]);
    expect(await marked("/docs/changelog/")).toEqual(["Docs true"]);
    expect(await marked("/docs/components/button/")).toEqual(["Components true"]);
    expect(await marked("/docs/explore/")).toEqual(["Explore page"]);
  });
});

test("the home page's search results are drawn as on the docs", async ({ page }) => {
  await page.goto(`${BASE}/`, { waitUntil: "networkidle" });
  const dialog = await openSearch(page, () => page.keyboard.press("ControlOrMeta+k"));
  await expect(dialog.locator(".search-results")).toHaveCSS("list-style-type", "none");
});

for (const width of [320, 375, 800]) {
  test.describe(`the home page at ${width}px`, () => {
    test.use({ viewport: { width, height: 812 } });
    test("keeps its height while the surfaces section starts and changes", async ({ page }) => {
      const section = page.locator("section[aria-labelledby=surfaces-h]");
      const height = () => section.evaluate((el) => el.getBoundingClientRect().height);
      await page.goto(`${BASE}/`, { waitUntil: "networkidle" });
      await expect(page.locator("astro-island:has(.map)"), "not started yet").toHaveAttribute("ssr", "");
      const before = await height();
      await section.scrollIntoViewIfNeeded();
      await expect(page.getByRole("tab", { name: "Map" })).toBeVisible();
      const seen: Record<string, number> = { started: await height() };
      // Clear of the sticky header, which would cover a tab at the top of the page.
      await section.getByRole("tablist").first().evaluate((el) => scrollBy({ top: el.getBoundingClientRect().top - 160, behavior: "instant" }));
      await page.getByRole("tab", { name: "Trace" }).click();
      for (const target of ["Button", "Field", "Table", "Token"]) {
        await section.getByRole("radio", { name: target }).click();
        for (const tab of await section.locator(".trace").getByRole("tab").all()) {
          await tab.click();
          seen[`${target} ${await tab.textContent()}`] = await height();
        }
      }
      expect(Object.keys(seen)).toHaveLength(1 + 4 * 7);
      expect(Object.entries(seen).filter(([, h]) => Math.abs(h - before) > 0.5), `it was ${before}px`).toEqual([]);
    });
  });
}

test("on a phone a new trace target starts at its top", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto(`${BASE}/`, { waitUntil: "networkidle" });
  const section = page.locator("section[aria-labelledby=surfaces-h]");
  await section.scrollIntoViewIfNeeded();
  await page.getByRole("tab", { name: "Trace" }).click();
  await section.getByRole("radio", { name: "Table" }).click();
  const panel = section.locator(".trace [role=tabpanel]:not([hidden])");
  await panel.evaluate((el) => { el.scrollTop = 3000; });
  expect(await panel.evaluate((el) => el.scrollTop)).toBeGreaterThan(0);
  await section.getByRole("radio", { name: "Field" }).click();
  expect(await panel.evaluate((el) => el.scrollTop)).toBe(0);
});

/** Every theme and page background the page painted, in order, from its first frame. */
async function recordPaints(page: Page) {
  await page.addInitScript(() => {
    const seen: string[] = ((window as never as { paints: string[] }).paints = []);
    const look = () => {
      const root = document.documentElement;
      const now = `${root.dataset.psiTheme} ${root.style.getPropertyValue("--psi-bg-primary")}`;
      if (document.body && seen.at(-1) !== now) seen.push(now);
      requestAnimationFrame(look);
    };
    requestAnimationFrame(look);
  });
}

test("a reload paints a derived brand in the page's own mode from the first frame", async ({ page }) => {
  test.setTimeout(60_000);
  const brief = "midnight fintech, confident and calm";
  const pair = deriveTheme(parsePrompt(brief));
  expect(pair.vector.mode, "the brand's own mode is the other one").toBe("dark");
  await page.route("**/api/theme", (route) => route.fulfill({ status: 204 }));
  await page.goto(`${BASE}/`, { waitUntil: "networkidle" });
  await page.evaluate(() => localStorage.setItem("psi-theme", "light"));
  await page.reload({ waitUntil: "networkidle" });
  await page.getByLabel("Brand brief").fill(brief);
  await page.getByRole("button", { name: "derive" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-psi-theme", "dark");
  await expect(page.getByText("zero failures")).toBeVisible();

  await recordPaints(page);
  const paints = () => page.evaluate(() => (window as never as { paints: string[] }).paints);
  const only = (mode: "light" | "dark") => [`${mode} ${pair[mode].customProperties["--psi-bg-primary"]}`];
  await page.goto(`${BASE}/docs/`, { waitUntil: "networkidle" });
  expect(await paints(), "a docs page, which never derives").toEqual(only("light"));
  await page.goto(`${BASE}/`, { waitUntil: "networkidle" });
  expect(await paints(), "the home page").toEqual(only("light"));
  await page.evaluate(() => localStorage.setItem("psi-theme", "dark"));
  await page.goto(`${BASE}/docs/`, { waitUntil: "networkidle" });
  expect(await paints(), "after the visitor chose dark").toEqual(only("dark"));
});

test("the Canopy frame paints its own member of a stored brand from the first frame", async ({ page }) => {
  const pair = deriveTheme(parsePrompt("midnight fintech, confident and calm"));
  const brand = { vector: pair.vector, caches: { light: pair.light.customProperties, dark: pair.dark.customProperties } };
  await page.addInitScript((b) => {
    localStorage.setItem("psi-brand", JSON.stringify(b));
    localStorage.setItem("psi-theme", "light");
  }, brand);
  await recordPaints(page);
  // Slowed, as a phone is: a script in the body let one frame of the visitor's mode through.
  await (await page.context().newCDPSession(page)).send("Emulation.setCPUThrottlingRate", { rate: 6 });
  for (const theme of ["dark", "light"] as const) {
    await page.goto(`${BASE}/docs/examples/showcase/canopy/?theme=${theme}`, { waitUntil: "networkidle" });
    const paints = await page.evaluate(() => (window as never as { paints: string[] }).paints);
    expect(paints).toEqual([`${theme} ${pair[theme].customProperties["--psi-bg-primary"]}`]);
  }
});
