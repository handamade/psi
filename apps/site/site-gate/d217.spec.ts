import { test, expect, type Page } from "@playwright/test";
import { deriveTheme, parsePrompt } from "@handamade/psi-tokens/generate";

import { FRAMED } from "../src/examples/framed";
import { BASE, runAxe } from "./helpers";

/** D217: the site's header, the icons page, and the faults it lost. */

test.describe("the header", () => {
  const links = (page: Page) => page.locator('header.site-header nav[aria-label="Site"] a');
  const marked = (page: Page) =>
    links(page).evaluateAll((as) => as.filter((a) => a.hasAttribute("aria-current")).map((a) => `${a.textContent} ${a.getAttribute("aria-current")}`));

  for (const [path, mark] of [
    ["/", []],
    ["/docs/", ["Docs page"]],
    ["/docs/icons/", ["Docs true"]],
    ["/docs/components/", ["Components page"]],
    ["/docs/components/button/", ["Components true"]],
    ["/docs/explore/", ["Explore page"]],
  ] as const) {
    test(`marks the section of ${path}`, async ({ page }) => {
      await page.goto(`${BASE}${path}`, { waitUntil: "networkidle" });
      await expect(links(page)).toHaveText(["Docs", "Components", "Explore"]);
      expect(await marked(page)).toEqual(mark);
    });
  }

  test("the mark is more than a colour", async ({ page }) => {
    await page.goto(`${BASE}/docs/`, { waitUntil: "networkidle" });
    await expect(links(page).filter({ hasText: "Docs" })).toHaveCSS("text-decoration-line", "underline");
    await expect(links(page).filter({ hasText: "Explore" })).toHaveCSS("text-decoration-line", "none");
  });

  for (const path of ["/", "/docs/"]) {
    test(`is 48px high on ${path}, its links in the middle, and has none on a phone`, async ({ page }) => {
      await page.setViewportSize({ width: 1440, height: 900 });
      await page.goto(`${BASE}${path}`, { waitUntil: "networkidle" });
      const box = await page.locator("header.site-header").boundingBox();
      expect(box).toMatchObject({ x: 0, y: 0, width: 1440, height: 48 });
      const middle = await page.evaluate(() => {
        const r = [...document.querySelectorAll('header.site-header nav[aria-label="Site"] a')].map((a) => a.getBoundingClientRect());
        return (r[0].left + r.at(-1)!.right) / 2;
      });
      expect(Math.abs(middle - 720)).toBeLessThanOrEqual(1);
      await page.setViewportSize({ width: 375, height: 800 });
      await expect(page.locator("header.site-header .site-page-link:visible")).toHaveCount(0);
      expect((await page.locator("header.site-header").boundingBox())!.height).toBe(48);
    });
  }

  test("does not flash its page links on a phone before scripts run", async ({ browser }) => {
    const page = await browser.newPage({ javaScriptEnabled: false, viewport: { width: 375, height: 800 } });
    await page.goto(`${BASE}/docs/`);
    await expect(page.locator("header.site-header .site-page-link").first()).toBeHidden();
    await page.close();
  });
});

test("a colour mode chosen on a docs page repaints the visitor's brand at once", async ({ page }) => {
  const pair = deriveTheme(parsePrompt("midnight fintech, confident and calm"));
  await page.addInitScript((b) => {
    localStorage.setItem("psi-brand", JSON.stringify(b));
    if (!localStorage.getItem("psi-theme")) localStorage.setItem("psi-theme", "light");
  }, { vector: pair.vector, caches: { light: pair.light.customProperties, dark: pair.dark.customProperties } });
  await page.goto(`${BASE}/docs/`, { waitUntil: "networkidle" });
  const painted = () => page.evaluate(() => `${document.documentElement.dataset.psiTheme} ${document.documentElement.style.getPropertyValue("--psi-bg-primary")}`);
  const want = (mode: "light" | "dark") => `${mode} ${pair[mode].customProperties["--psi-bg-primary"]}`;
  expect(await painted()).toBe(want("light"));
  for (const [was, name, mode] of [["light", "Dark", "dark"], ["dark", "Light", "light"]] as const) {
    await page.getByRole("button", { name: `Colour mode: ${was}` }).click();
    await page.getByRole("menuitemradio", { name }).click();
    // The colours are in place within a frame or two, under a page that is still being drawn (D235).
    await expect.poll(painted, { timeout: 1000 }).toBe(want(mode));
  }
});

test("code in a props table is never broken inside a word", async ({ page }) => {
  test.setTimeout(120_000);
  for (const width of [375, 768, 1200, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    for (const slug of ["button", "combobox", "table"]) {
      await page.goto(`${BASE}/docs/components/${slug}/`);
      const cells = await page.getByRole("region", { name: /^\w+ props$/ }).locator("td code").evaluateAll((codes) =>
        codes.map((code) => {
          const walk = document.createTreeWalker(code, NodeFilter.SHOW_TEXT);
          let broken = false;
          for (let text = walk.nextNode() as Text | null; text; text = walk.nextNode() as Text | null) {
            for (const m of text.data.matchAll(/[\w-]{2,}/g)) {
              const range = document.createRange();
              range.setStart(text, m.index);
              range.setEnd(text, m.index + m[0].length);
              if (new Set([...range.getClientRects()].map((r) => Math.round(r.top))).size > 1) broken = true;
            }
          }
          return { code: code.textContent, broken };
        }),
      );
      expect(cells.length).toBeGreaterThan(10);
      expect(cells.filter((c) => c.broken), `${slug} at ${width}`).toEqual([]);
    }
  }
});

test.describe("the icons page", () => {
  const cells = ".icon-grid li";

  test("has the whole list without JavaScript", async ({ browser }) => {
    const page = await browser.newPage({ javaScriptEnabled: false });
    await page.goto(`${BASE}/docs/icons/`);
    expect(await page.locator(cells).count()).toBeGreaterThan(40);
    expect(await page.locator(`${cells} svg`).count()).toBeGreaterThanOrEqual(await page.locator(cells).count());
    await page.close();
  });

  test("finds an icon by a word for it, says how many, and copies its import", async ({ page, context }) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await page.goto(`${BASE}/docs/icons/`, { waitUntil: "networkidle" });
    const search = page.getByRole("searchbox", { name: "Search icons" });
    await search.fill("github");
    await expect(page.locator(cells)).toHaveCount(1);
    await expect(page.getByText("1 icon", { exact: true })).toBeAttached();
    await page.getByRole("button", { name: "Copy import of IconGitHub" }).click();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('import { IconGitHub } from "@handamade/psi-react";');
    await search.fill("no such icon");
    await expect(page.locator(cells)).toHaveCount(0);
    await expect(page.getByText("No icon matches.")).toBeVisible();
  });

  test("is in the sidebar, the search and the sitemap", async ({ page, request }) => {
    await page.goto(`${BASE}/docs/icons/`, { waitUntil: "networkidle" });
    await expect(page.locator("#docs-sidebar [aria-current]")).toHaveText("Icons");
    await page.keyboard.press("ControlOrMeta+k");
    await page.getByRole("searchbox", { name: "Search the docs" }).fill("icons");
    await expect(page.getByRole("dialog").getByRole("link", { name: /^Icons/ }).first()).toBeVisible();
    expect(await (await request.get(`${BASE}/sitemap-0.xml`)).text()).toContain("<loc>https://psi.kurkin.de/docs/icons/</loc>");
  });
});

test("Canopy's code links each component to its page", async ({ page, request }) => {
  await page.goto(`${BASE}/`, { waitUntil: "networkidle" });
  const links = await page.locator(".code-view pre a").evaluateAll((as) => as.map((a) => [a.textContent!, a.getAttribute("href")!]));
  expect(new Map(links as [string, string][]).get("Table")).toBe("/docs/components/table/");
  for (const href of new Set(links.map(([, h]) => h))) expect((await request.get(`${BASE}${href}`)).status(), href).toBe(200);
});

test("the docs' prose rules stop at a live example", async ({ page }) => {
  await page.goto(`${BASE}/docs/components/button/`, { waitUntil: "networkidle" });
  const own = await page.locator(".example-preview").first().evaluate((box) => {
    const root = document.createElement("div");
    root.style.cssText = "font: italic 11px/13px serif; color: rgb(1, 2, 3)";
    root.innerHTML = "<p>a</p><ul><li>b</li></ul><code>c</code><table><tbody><tr><td>d</td></tr></tbody></table>";
    box.append(root);
    const s = (q: string) => getComputedStyle(root.querySelector(q)!);
    return {
      p: `${s("p").fontSize} ${s("p").color}`,
      li: `${s("li").fontSize} ${s("li").color}`,
      code: s("code").backgroundColor,
      td: s("td").borderBottomWidth,
    };
  });
  expect(own).toEqual({ p: "11px rgb(1, 2, 3)", li: "11px rgb(1, 2, 3)", code: "rgba(0, 0, 0, 0)", td: "0px" });
});

test("every table of a guide and a token page is in a scroll region with a name", async ({ page }) => {
  for (const path of ["/docs/get-started/theming/", "/docs/get-started/numbers/", "/docs/get-started/ui-sdk/", "/docs/tokens/color/", "/docs/tokens/spacing/"]) {
    await page.goto(`${BASE}${path}`, { waitUntil: "networkidle" });
    expect(await page.locator(".docs-content table").count(), path).toBeGreaterThan(0);
    const bare = await page.locator(".docs-content table").evaluateAll((ts) =>
      ts.filter((t) => !t.closest(".example-preview") && !t.closest('[role="region"][aria-label][tabindex="0"]')).length);
    expect(bare, path).toBe(0);
  }
});

test("only a framed example has a page, and it passes axe", async ({ page, request }) => {
  for (const key of FRAMED) {
    for (const theme of ["light", "dark"]) {
      await page.addInitScript((t) => localStorage.setItem("psi-theme", t), theme);
      const res = await page.goto(`${BASE}/docs/examples/${key}/`, { waitUntil: "networkidle" });
      expect(res?.status(), key).toBe(200);
      expect(await runAxe(page), `${key} (${theme})`).toEqual([]);
    }
  }
  expect((await request.get(`${BASE}/docs/examples/button/variants/`)).status()).toBe(404);
});

test("robots.txt names the sitemap, and an indexed page names its own address", async ({ page, request }) => {
  const robots = await (await request.get(`${BASE}/robots.txt`)).text();
  const sitemap = robots.match(/^Sitemap: https:\/\/psi\.kurkin\.de(\S+)$/m)![1];
  expect((await request.get(`${BASE}${sitemap}`)).status()).toBe(200);
  const canonical = page.locator('link[rel="canonical"]');
  for (const path of ["/", "/docs/", "/docs/explore/", "/docs/components/button/"]) {
    await page.goto(`${BASE}${path}`);
    await expect(canonical).toHaveCount(1);
    await expect(canonical).toHaveAttribute("href", `https://psi.kurkin.de${path}`);
    await expect(page.locator('meta[name="robots"]')).toHaveCount(0);
  }
  await page.goto(`${BASE}/docs/examples/showcase/canopy/`);
  await expect(canonical).toHaveCount(0);
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", "noindex");
});

test("a brand stored with one mode never paints the other, now or after a reload", async ({ page }) => {
  const pair = deriveTheme(parsePrompt("midnight fintech, confident and calm"));
  await page.addInitScript((b) => {
    if (!localStorage.getItem("psi-brand")) localStorage.setItem("psi-brand", JSON.stringify(b));
    if (!localStorage.getItem("psi-theme")) localStorage.setItem("psi-theme", "light");
  }, { vector: pair.vector, cache: pair.light.customProperties, mode: "light" });
  const own = () => page.evaluate(() => document.documentElement.style.getPropertyValue("--psi-bg-primary"));
  await page.goto(`${BASE}/docs/`, { waitUntil: "networkidle" });
  expect(await own()).toBe(pair.light.customProperties["--psi-bg-primary"]);
  await page.getByRole("button", { name: "Colour mode: light" }).click();
  await page.getByRole("menuitemradio", { name: "Dark" }).click();
  await expect.poll(own, { timeout: 1000 }).toBe("");
  await page.reload({ waitUntil: "networkidle" });
  expect(await own()).toBe("");
});
