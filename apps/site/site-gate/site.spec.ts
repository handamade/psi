import { test, expect, type Page } from "@playwright/test";

import { BASE as ORIGIN, runAxe } from "./helpers";

const BASE = `${ORIGIN}/`;

for (const theme of ["light", "dark"] as const) {
  test(`no axe violations (${theme})`, async ({ page }) => {
    await page.addInitScript((t) => localStorage.setItem("psi-theme", t), theme);
    await page.goto(BASE, { waitUntil: "networkidle" });
    // Prove the seed actually took. Without this, a future key rename would
    // leave both runs on the same appearance and pass anyway (D57).
    await expect(page.locator("html")).toHaveAttribute("data-psi-theme", theme);
    expect(await runAxe(page)).toEqual([]);
  });
}

/**
 * The theme console's derive labels, measured directly at both ends of the Δ
 * slider. axe audits the page once, at rest; the slider moves the swatches'
 * lightness, so only a measurement after moving it covers what a visitor sees.
 *
 * These labels used to sit ON the accent swatches: measured 4.38:1 at rest and
 * 2.88:1 with the Δ slider at maximum — a contrast demo that failed contrast.
 * They were moved below the swatches, onto the card. If anyone moves them back,
 * the effective background becomes the accent fill again and this fails. (D76)
 */
test("the hero's derive labels clear AA at both slider extremes", async ({ page }) => {
  await page.goto(BASE, { waitUntil: "networkidle" });

  const measure = () =>
    page.evaluate(() => {
      // getComputedStyle returns OKLCH verbatim for these tokens, so parse it.
      const oklchToSrgb = (L: number, C: number, H: number) => {
        const h = (H * Math.PI) / 180;
        const a = C * Math.cos(h);
        const bb = C * Math.sin(h);
        const l = (L + 0.3963377774 * a + 0.2158037573 * bb) ** 3;
        const m = (L - 0.1055613458 * a - 0.0638541728 * bb) ** 3;
        const s = (L - 0.0894841775 * a - 1.291485548 * bb) ** 3;
        const lin = [
          4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
          -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
          -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
        ];
        return lin.map((x) => {
          const v = x <= 0.0031308 ? 12.92 * x : 1.055 * Math.pow(Math.max(x, 0), 1 / 2.4) - 0.055;
          return Math.min(1, Math.max(0, v)) * 255;
        });
      };

      /** Throws on an unrecognised format — a silent pass would defeat the test. */
      const parse = (css: string): [number, number, number, number] => {
        const n = css.match(/-?[\d.]+%?/g)?.map((v) =>
          v.endsWith("%") ? parseFloat(v) / 100 : parseFloat(v),
        );
        if (!n) throw new Error(`unparseable color: ${css}`);
        if (css.startsWith("rgb")) return [n[0], n[1], n[2], n[3] ?? 1];
        if (css.startsWith("oklch")) {
          const [r, g, b] = oklchToSrgb(n[0], n[1], n[2]);
          return [r, g, b, n[3] ?? 1];
        }
        throw new Error(`unsupported color format, cannot verify contrast: ${css}`);
      };

      const over = (fg: number[], bg: number[]) =>
        fg.slice(0, 3).map((c, i) => c * fg[3] + bg[i] * (1 - fg[3]));

      const lum = (rgb: number[]) => {
        const a = rgb.map((v) => {
          const x = v / 255;
          return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
        });
        return 0.2126 * a[0] + 0.7152 * a[1] + 0.0722 * a[2];
      };

      /** Walk ancestors compositing every translucent layer, so a label on a
       *  swatch resolves against the swatch, not the page. */
      const effectiveBg = (el: Element): number[] => {
        const layers: number[][] = [];
        for (let n: Element | null = el; n; n = n.parentElement) {
          const c = parse(getComputedStyle(n).backgroundColor);
          if (c[3] > 0) layers.push(c);
          if (c[3] === 1) break;
        }
        return layers.reduceRight((acc, c) => over(c, acc), [255, 255, 255]);
      };

      const labels = [...document.querySelectorAll(".derive-cell .annot")];
      return labels.map((el) => {
        const bg = effectiveBg(el);
        const fg = over(parse(getComputedStyle(el).color), bg);
        const [hi, lo] = [lum(fg), lum(bg)].sort((a, b) => b - a);
        return {
          text: el.textContent?.trim() ?? "",
          ratio: Math.round(((hi + 0.05) / (lo + 0.05)) * 100) / 100,
        };
      });
    });

  const atRest = await measure();
  // Three swatches, each with a name and the formula under it.
  expect(atRest.length, "no derive labels found — the widget moved or was removed").toBe(6);
  for (const { text, ratio } of atRest) {
    expect(ratio, `derive label "${text}" at rest measures ${ratio}:1`).toBeGreaterThanOrEqual(4.5);
  }

  // Drag Δ to its maximum: the swatches lighten, and if a label were on one it
  // would fail here even when it passed at rest.
  await page.locator(".derive-controls input[type=range]").evaluate((el: HTMLInputElement) => {
    const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
    set.call(el, el.max);
    el.dispatchEvent(new Event("input", { bubbles: true }));
  });
  await page.waitForTimeout(150);

  for (const { text, ratio } of await measure()) {
    expect(ratio, `derive label "${text}" at max Δ measures ${ratio}:1`).toBeGreaterThanOrEqual(4.5);
  }
});

// The counts must be right *on the page*, not just in source. check-docs-drift
// can only see source text, so it cannot catch a stat line being deleted or an
// interpolation rewired to the wrong fact. Only a rendered assertion closes that.
test("the rendered page states the package's real counts", async ({ page }) => {
  await page.goto(BASE, { waitUntil: "networkidle" });
  const { readFileSync } = await import("node:fs");
  const manifest = JSON.parse(readFileSync("packages/react/dist/manifest.json", "utf8")) as { components: unknown[] };
  const body = await page.locator("body").innerText();
  expect(body).toContain(`All ${manifest.components.length} components`);
  expect(body).toMatch(/\d+ decisions so far/);
});

// Every Storybook link the site generates must resolve to a real docs page —
// three of them 404'd when the roster was first derived (Task 3 finding I1).
// Checking the URL *shape* (starts with "/docs/") is not enough: a link with
// the right shape but a wrong story id is exactly the 404 class I1 was about,
// and it would still pass a shape-only check. So this reads Storybook's own
// build index — a JSON manifest of every real story/docs id — and asserts
// every id the site generates is actually present in it.
test("no Storybook link points at a missing docs page", async ({ page }) => {
  const { readFileSync, existsSync } = await import("node:fs");
  const indexPath = "apps/storybook/storybook-static/index.json";
  if (!existsSync(indexPath)) {
    throw new Error(
      `${indexPath} is missing. Run \`pnpm build\` first — this test needs ` +
        "the Storybook static build's index to check generated links against.",
    );
  }
  const index = JSON.parse(readFileSync(indexPath, "utf8")) as {
    entries: Record<string, unknown>;
  };
  const knownIds = new Set(Object.keys(index.entries));
  expect(knownIds.size).toBeGreaterThan(0);

  await page.goto(BASE, { waitUntil: "networkidle" });
  // getAttribute, not `.href`: the map's <a> elements are SVG, whose `.href` is an object.
  const ids = await page.evaluate(() =>
    [...document.querySelectorAll("a[href*='?path=/docs/']")].map(
      (a) => new URL(a.getAttribute("href")!, location.href).searchParams.get("path") ?? "",
    ),
  );
  expect(ids.length).toBeGreaterThan(0);
  expect(ids.filter((id) => !id.startsWith("/docs/"))).toEqual([]);

  const missing = ids
    .map((id) => id.replace(/^\/docs\//, ""))
    .filter((id) => !knownIds.has(id));
  expect(missing, "generated ids missing from the Storybook build index").toEqual([]);
});

// 320 is the WCAG reflow floor. 760 sits between breakpoints.sm (560) and
// breakpoints.md (960): the phone chrome with the wider page gutter. 1440 is desktop.
for (const width of [320, 760, 1440]) {
  test(`no horizontal overflow at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.goto(BASE, { waitUntil: "networkidle" });
    const { scrollW, clientW, offenders } = await page.evaluate(() => {
      const clientW = document.documentElement.clientWidth;
      const offenders: string[] = [];
      // A tab list that does not fit scrolls inside itself (D182). What it hides
      // is past the edge and clipped; the list itself is still held to the edge.
      const inScroller = (el: Element) => {
        for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
          if (p.getAttribute("role") === "tablist" && getComputedStyle(p).overflowX === "auto") return true;
        }
        return false;
      };
      for (const el of document.querySelectorAll("body *")) {
        const r = el.getBoundingClientRect();
        if (r.width > 0 && r.right > clientW + 1 && !inScroller(el)) {
          offenders.push(
            `${el.tagName}.${String(el.className).split(" ")[0]}@${Math.round(r.right)}`,
          );
        }
      }
      return {
        scrollW: document.documentElement.scrollWidth,
        clientW,
        offenders: [...new Set(offenders)].slice(0, 5),
      };
    });
    expect(offenders, `elements past the viewport edge at ${width}px`).toEqual([]);
    expect(scrollW).toBe(clientW);
  });
}

test.describe("without JavaScript", () => {
  test.use({ javaScriptEnabled: false });

  test("every section is in the HTML", async ({ page }) => {
    await page.goto(BASE);
    await expect(page.locator("h1")).toHaveCount(1);
    for (const h of ["One source, every surface", "Built only from Psi", "How it's built"]) {
      await expect(page.getByRole("heading", { level: 2, name: h })).toBeVisible();
    }
    await expect(page.locator("main")).toContainText("variant"); // the trace's default Docs excerpt
    // Canopy is a framed example: the homepage holds the iframe, the frame is a static page.
    const frame = page.locator('main iframe[src*="/docs/examples/showcase/canopy/"]');
    await expect(frame).toHaveCount(1);
    expect(((await frame.getAttribute("title")) ?? "").trim().length).toBeGreaterThan(0);
  });

  test("the Canopy frame page server-renders its zone table", async ({ page }) => {
    await page.goto(`${BASE}docs/examples/showcase/canopy/`);
    await expect(page.locator("table").filter({ hasText: "B · Basil" })).toHaveCount(1);
  });
});

for (const theme of ["light", "dark"] as const) {
  test(`the Canopy frame page has no axe violations (${theme})`, async ({ page }) => {
    await page.goto(`${BASE}docs/examples/showcase/canopy/?theme=${theme}`, { waitUntil: "networkidle" });
    await expect(page.locator("html")).toHaveAttribute("data-psi-theme", theme);
    expect(await runAxe(page)).toEqual([]);
  });
}

test("the header links pages, never fragments", async ({ page }) => {
  await page.goto(BASE, { waitUntil: "networkidle" });
  const hrefs = await page.locator("header.site-header a").evaluateAll((as) => as.map((a) => a.getAttribute("href")));
  expect(hrefs.length).toBeGreaterThan(0);
  expect(hrefs.filter((h) => h?.includes("#"))).toEqual([]);
});

// CodeView's copy button announces through announce(); the homepage has no
// DocsShell, so CanopyIsland mounts the one bridge. Without it a copy on / is silent.
test("a copy on the homepage is spoken once", async ({ page }) => {
  await page.goto(BASE, { waitUntil: "networkidle" });
  await page.getByRole("heading", { level: 2, name: "Built only from Psi" }).scrollIntoViewIfNeeded();
  // client:visible: the markup is there before the island hydrates, so wait for Astro to drop `ssr`.
  await expect(page.locator("astro-island:has(.canopy)")).not.toHaveAttribute("ssr", "");
  await page.evaluate(() => window.dispatchEvent(new CustomEvent("psi-site:announce", { detail: "Copied" })));
  await expect(page.getByText("Copied", { exact: true })).toHaveCount(1);
});

test.describe("at 375px", () => {
  test.use({ viewport: { width: 375, height: 812 } });

  test("no axe violations, light and dark, with the mobile layout hydrated", async ({ browser }) => {
    for (const theme of ["light", "dark"] as const) {
      const context = await browser.newContext({ viewport: { width: 375, height: 812 } });
      const page = await context.newPage();
      await page.addInitScript((t) => localStorage.setItem("psi-theme", t), theme);
      await page.goto(BASE, { waitUntil: "networkidle" });
      await expect(page.locator("html")).toHaveAttribute("data-psi-theme", theme);
      // Both islands are client:visible: bring each into view so the audit sees the hydrated mobile layout.
      await page.getByRole("heading", { level: 2, name: "One source, every surface" }).scrollIntoViewIfNeeded();
      await expect(page.getByRole("tab", { name: "Map" })).toBeVisible();
      await page.getByRole("heading", { level: 2, name: "Built only from Psi" }).scrollIntoViewIfNeeded();
      await expect(page.getByRole("tab", { name: "Preview" })).toBeVisible();
      expect(await runAxe(page), theme).toEqual([]);
      await context.close();
    }
  });

  test("the bottom bar's targets are at least 48px, and Menu opens and closes the drawer", async ({ page }) => {
    await page.goto(BASE, { waitUntil: "networkidle" });
    const bar = page.getByRole("navigation", { name: "Site, bottom" });
    await expect(bar).toBeVisible();
    const heights = await bar.locator("a, button").evaluateAll((els) => els.map((e) => e.getBoundingClientRect().height));
    expect(heights.length, "Docs, Components, Menu").toBeGreaterThanOrEqual(3);
    for (const h of heights) expect(h).toBeGreaterThanOrEqual(48);
    const menu = page.getByRole("button", { name: "Menu" });
    await menu.click();
    await expect(page.getByRole("dialog", { name: "Menu" })).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog", { name: "Menu" })).toBeHidden();
    await expect(menu).toBeFocused();
  });

  test("Map shows first, and a surface on the map opens the trace on it", async ({ page }) => {
    await page.goto(BASE, { waitUntil: "networkidle" });
    // The trace island hydrates when visible (client:visible); scroll to it first.
    await page.getByRole("heading", { level: 2, name: "One source, every surface" }).scrollIntoViewIfNeeded();
    await expect(page.getByRole("tab", { name: "Map" })).toBeVisible();
    await page.locator('a[data-surface="mcp"]').click();
    await expect(page.getByRole("tab", { name: "Trace" })).toHaveAttribute("aria-selected", "true");
    await expect(page.getByRole("tab", { name: "MCP" })).toHaveAttribute("aria-selected", "true");
  });

  test("the same bottom bar on a docs page, and Escape returns focus to Menu", async ({ page }) => {
    await page.goto(`${BASE}docs/`, { waitUntil: "networkidle" });
    await expect(page.getByRole("navigation", { name: "Site, bottom" })).toBeVisible();
    const menu = page.getByRole("button", { name: "Menu" });
    await menu.click();
    await expect(page.getByRole("dialog", { name: "Menu" })).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog", { name: "Menu" })).toBeHidden();
    await expect(menu).toBeFocused();
  });

  // The bar's clearance is padded by the scrollers that end under it, never by
  // <body>: the docs shell is 100dvh, and body padding scrolled the whole
  // document by the bar's height, header and all (876 against 812).
  for (const path of ["docs/", "docs/examples/showcase/canopy/"]) {
    test(`/${path} does not scroll the document`, async ({ page }) => {
      await page.goto(`${BASE}${path}`, { waitUntil: "networkidle" });
      const m = await page.evaluate(() => ({
        scroll: document.documentElement.scrollHeight,
        client: document.documentElement.clientHeight,
      }));
      expect(m.scroll, `scrollHeight against clientHeight`).toBe(m.client);
    });
  }

  test("a docs page's header stays at the top when the window is scrolled", async ({ page }) => {
    await page.goto(`${BASE}docs/`, { waitUntil: "networkidle" });
    // "instant": the site sets scroll-behavior: smooth, and a smooth scroll would not have moved yet.
    await page.evaluate(() => window.scrollTo({ top: 1000, behavior: "instant" }));
    const top = await page.locator("header.site-header").evaluate((el) => el.getBoundingClientRect().top);
    expect(top).toBe(0);
  });

  test("the homepage's footer clears the bottom bar", async ({ page }) => {
    await page.goto(BASE, { waitUntil: "networkidle" });
    await page.evaluate(() => window.scrollTo({ top: document.documentElement.scrollHeight, behavior: "instant" }));
    const m = await page.evaluate(() => {
      const links = document.querySelector(".site-footer p")!.getBoundingClientRect();
      const bar = document.querySelector('nav[aria-label="Site, bottom"]')!.getBoundingClientRect();
      return { textBottom: links.bottom, barTop: bar.top };
    });
    expect(m.textBottom).toBeLessThanOrEqual(m.barTop);
  });

  test("Open navigation in the Menu moves focus into the docs sidebar", async ({ page }) => {
    await page.goto(`${BASE}docs/components/button/`, { waitUntil: "networkidle" });
    await page.getByRole("button", { name: "Menu" }).click();
    await page.getByRole("button", { name: "Open navigation" }).click();
    await expect(page.locator("#docs-sidebar")).toBeVisible();
    await expect(page.locator("#docs-sidebar [aria-current]")).toBeFocused();
  });

  test("a docs page's last content clears the bottom bar", async ({ page }) => {
    await page.goto(`${BASE}docs/components/button/`, { waitUntil: "networkidle" });
    const toEnd = () => page.evaluate(() => { const m = document.querySelector<HTMLElement>("main#main")!; m.scrollTop = m.scrollHeight; });
    await toEnd();
    await page.evaluate(() => new Promise<void>((r) => requestAnimationFrame(() => requestAnimationFrame(() => r()))));
    await toEnd();
    const m = await page.evaluate(() => {
      const main = document.querySelector<HTMLElement>("main#main")!;
      const bar = document.querySelector<HTMLElement>('nav[aria-label="Site, bottom"]')!.getBoundingClientRect();
      let last: Element | null = null;
      for (const el of main.querySelectorAll("*")) {
        const r = el.getBoundingClientRect();
        if (r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== "hidden") last = el;
      }
      return {
        atEnd: main.scrollTop + main.clientHeight >= main.scrollHeight - 1,
        lastBottom: last!.getBoundingClientRect().bottom,
        barTop: bar.top,
        barHeight: bar.height,
      };
    });
    expect(m.atEnd, "main scrolled to its end").toBe(true);
    expect(m.barHeight).toBeGreaterThanOrEqual(48);
    expect(m.lastBottom).toBeLessThanOrEqual(m.barTop);
  });
});

test("every trace Storybook link names a story Storybook built", async ({ page }) => {
  const { readFileSync } = await import("node:fs");
  const index = JSON.parse(readFileSync("apps/storybook/storybook-static/index.json", "utf8")) as { entries: Record<string, unknown> };
  await page.goto(BASE, { waitUntil: "networkidle" });
  const trace = page.getByRole("radiogroup", { name: "Trace" });
  await trace.scrollIntoViewIfNeeded();
  let checked = 0;
  for (const target of ["Button", "Field", "Table", "Token"]) {
    await trace.getByRole("radio", { name: target }).click();
    await expect(trace.getByRole("radio", { name: target })).toHaveAttribute("aria-checked", "true");
    const href = await page.locator('a.map-link[data-surface="storybook"]').first().getAttribute("href");
    const id = new URL(href!, "http://x/").searchParams.get("path")!.replace(/^\/docs\//, "");
    expect(Object.keys(index.entries), `${target}: ${href}`).toContain(id);
    checked++;
  }
  expect(checked).toBeGreaterThanOrEqual(4);
});

// A 110-character default that could not wrap once left the types a column one letter wide.
for (const width of [320, 375, 800, 1440]) {
  test(`the trace's property rows fit and keep short words whole at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(BASE, { waitUntil: "networkidle" });
    const section = page.locator("section[aria-labelledby=surfaces-h]");
    await section.scrollIntoViewIfNeeded();
    if (width < 960) await page.getByRole("tab", { name: "Trace" }).click();
    for (const target of ["Button", "Field", "Table", "Token"]) {
      const radio = section.getByRole("radio", { name: target });
      await radio.click();
      await expect(radio).toHaveAttribute("aria-checked", "true");
      const m = await section.locator(".trace [role=tabpanel]:not([hidden])").evaluate((panel) => {
        const range = document.createRange();
        let words = 0;
        const broken: string[] = [];
        for (const code of panel.querySelectorAll(".trace-rows code")) {
          const text = code.firstChild!;
          for (const word of text.textContent!.matchAll(/(?<!\S)\S{2,7}(?!\S)/g)) {
            range.setStart(text, word.index);
            range.setEnd(text, word.index + word[0].length);
            words++;
            if (new Set([...range.getClientRects()].map((r) => Math.round(r.top))).size > 1) broken.push(word[0]);
          }
        }
        const table = panel.querySelector(".trace-rows")!.getBoundingClientRect();
        return { words, broken, past: table.right - panel.getBoundingClientRect().right };
      });
      expect(m.words, target).toBeGreaterThan(3);
      expect(m.broken, `${target}: words of up to 7 characters on two lines`).toEqual([]);
      expect(m.past, `${target}: past the panel's edge`).toBeLessThanOrEqual(0);
    }
  });
}

/** A brand as the homepage stored it before D209: one mode's colours. The cache is
 * a stand-in whose one value is a light background, as if the homepage had been
 * painted light. */
const LIGHT_PAINTED_BRAND = {
  vector: { hue: 30, chroma: "vivid", mode: "light", radius: 8, name: "gate-brand" },
  cache: { "--psi-bg-primary": "oklch(0.99 0 0)" },
  mode: "light",
};

test("hydrating the homepage logs no errors, with a stored dark mode and brand", async ({ page }) => {
  const errors: string[] = [];
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  page.on("pageerror", (e) => errors.push(e.message));
  await page.addInitScript((brand) => {
    localStorage.setItem("psi-theme", "dark");
    localStorage.setItem("psi-brand", JSON.stringify(brand));
  }, LIGHT_PAINTED_BRAND);
  await page.goto(BASE, { waitUntil: "networkidle" });
  await expect(page.locator("html")).toHaveAttribute("data-psi-theme", "dark");
  // The brand was read and kept: the console re-derived it rather than rejecting it.
  await expect(page.locator("html")).toHaveAttribute("data-psi-custom", "");
  expect(JSON.parse((await page.evaluate(() => localStorage.getItem("psi-brand")))!).vector.name).toBe("gate-brand");
  // The header's mode button names the mode that is showing.
  await expect(page.locator("header.site-header").getByRole("button", { name: "Colour mode: dark" })).toBeVisible();
  expect(errors).toEqual([]);
});

/** The relative luminance of an element's background, whatever colour syntax
 * the browser computes it in: a canvas resolves it to sRGB. */
async function bgLuminance(page: Page, selector: string): Promise<number> {
  return page.evaluate((sel) => {
    const ctx = document.createElement("canvas").getContext("2d")!;
    ctx.fillStyle = getComputedStyle(document.querySelector(sel)!).backgroundColor;
    ctx.fillRect(0, 0, 1, 1);
    const [r, g, b] = [...ctx.getImageData(0, 0, 1, 1).data].map((v) => {
      const x = v / 255;
      return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  }, selector);
}

test("the Canopy frame paints each segment's own member of a stored brand", async ({ page }) => {
  await page.addInitScript((brand) => localStorage.setItem("psi-brand", JSON.stringify(brand)), LIGHT_PAINTED_BRAND);
  for (const [theme, dark] of [["dark", true], ["light", false]] as const) {
    await page.goto(`${BASE}docs/examples/showcase/canopy/?theme=${theme}`, { waitUntil: "networkidle" });
    await expect(page.locator("html")).toHaveAttribute("data-psi-theme", theme);
    await expect(page.locator("html")).toHaveAttribute("data-psi-custom", "");
    // body's background eases over 200ms, so poll until it settles.
    const luminance = expect.poll(() => bgLuminance(page, "body"), { message: `${theme} segment body luminance` });
    if (dark) await luminance.toBeLessThan(0.1);
    else await luminance.toBeGreaterThan(0.5);
  }
});

test("an unknown ?theme= in the Canopy frame is dark", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("psi-theme", "light"));
  await page.goto(`${BASE}docs/examples/showcase/canopy/?theme=nope`, { waitUntil: "networkidle" });
  await expect(page.locator("html")).toHaveAttribute("data-psi-theme", "dark");
});
