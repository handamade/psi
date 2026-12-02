import { gzipSync } from "node:zlib";
import { test, expect, type Page } from "@playwright/test";

import { BASE, runAxe } from "./helpers";

const URL = `${BASE}/docs/explore/`;
const THEMES = ["light", "dark", "acme", "ember"];
// The four font roles are the only names `scopeRoot` leaves out: the site's own fonts are inherited.
const FONT_ROLES = ["--psi-font-sans", "--psi-font-serif", "--psi-font-mono", "--psi-font-display"];
// Fixed at the measured gzipped size of the built HTML times 1.25, rounded up to the next 1000.
const BUDGET = 25000; // measured 19651 on 2026-12-02, times 1.25
const wallState = (page: Page) =>
  page.locator("[data-explore-scope]").first().evaluate((el: HTMLElement) => [el.dataset.psiTheme, el.dataset.psiForce]);

for (const theme of ["light", "dark"] as const) {
  test(`/docs/explore/ has no axe violations (${theme})`, async ({ page }) => {
    await page.addInitScript((t) => localStorage.setItem("psi-theme", t), theme);
    await page.goto(`${URL}?theme=${theme}`, { waitUntil: "networkidle" });
    await expect(page.getByRole("search", { name: "Filter specimens" })).toBeVisible();
    expect(await runAxe(page)).toEqual([]);
  });
}

test("a link restores the view, and defaults leave the URL", async ({ page }) => {
  await page.goto(`${URL}?q=button&variant=danger&size=32&state=pressed&theme=ember&bogus=1`);
  await expect(page.getByLabel("Variant")).toHaveValue("danger");
  await expect(page.locator('[data-cell="button/danger/32"]')).toBeVisible();
  await expect(page.locator('[data-cell="button/accent/32"]')).toBeHidden();
  expect(await wallState(page)).toEqual(["ember", "hover active"]);
  expect(page.url()).not.toContain("bogus");
  await page.getByLabel("State").selectOption("rest");
  await page.getByLabel("Specimen theme").selectOption("light");
  await expect.poll(() => page.url()).toBe(`${URL}?q=button&variant=danger&size=32`);
});

test("a filter that matches nothing says so and can be cleared", async ({ page }) => {
  await page.goto(`${URL}?q=nothing-is-called-this`);
  await expect(page.getByText("No specimens match")).toBeVisible();
  await page.getByRole("button", { name: "Clear filters" }).click();
  await expect(page.locator('[data-cell="button/accent/32"]')).toBeVisible();
});

test("Clear filters keeps the chosen state and theme", async ({ page }) => {
  await page.goto(`${URL}?q=nothing-is-called-this&state=hover&theme=dark`);
  await page.getByRole("button", { name: "Clear filters" }).click();
  await expect(page.locator('[data-cell="button/accent/32"]')).toBeVisible();
  expect(await wallState(page)).toEqual(["dark", "hover"]);
  await expect.poll(() => page.url()).toBe(`${URL}?state=hover&theme=dark`);
  await expect(page.getByLabel("Component")).toHaveValue("");
});

test.describe("forced states equal real ones", () => {
  test.use({ contextOptions: { reducedMotion: "reduce" } });

  const targets = [
    ["button/accent/32", "button"],
    ["input/32", "input"],
    ["tabs/horizontal", '[role="tab"]:nth-of-type(2)'],
  ] as const;

  for (const [cell, selector] of targets) {
    test(cell, async ({ page }) => {
      await page.goto(URL, { waitUntil: "networkidle" });
      const el = page.locator(`[data-cell="${cell}"] ${selector}`);
      const look = async () => {
        await page.waitForTimeout(50);
        return el.evaluate((node) => {
          const s = getComputedStyle(node);
          return [s.backgroundColor, s.color, s.borderColor, s.boxShadow, s.outlineStyle, s.outlineColor, s.outlineWidth];
        });
      };
      const force = (value: string) =>
        page.locator("[data-explore-scope]").evaluateAll((els, v) => els.forEach((e) => ((e as HTMLElement).dataset.psiForce = v)), value);
      // The wall is inert; only a live control can be hovered and focused.
      await page.locator(`[data-cell="${cell}"] .explore-specimen`).evaluate((n) => n.removeAttribute("inert"));
      const rest = await look();

      await el.hover();
      const hover = await look();
      await page.mouse.move(0, 0);
      await force("hover");
      expect(await look(), "hover").toEqual(hover);
      expect(hover, "hover changes something").not.toEqual(rest);
      await force("");

      await page.keyboard.press("Tab"); // so the next focus() counts as a keyboard one
      await el.evaluate((n: HTMLElement) => n.focus());
      const focus = await look();
      await el.evaluate((n: HTMLElement) => n.blur());
      await force("focus-visible");
      expect(await look(), "focus").toEqual(focus);
      expect(focus, "focus changes something").not.toEqual(rest);
    });
  }
});

for (const theme of THEMES) {
  test(`a ${theme} scope has the tokens of a ${theme} page`, async ({ page }) => {
    await page.goto(`${BASE}/docs/explore/frame/app-shell/0/?theme=${theme}`, { waitUntil: "networkidle" });
    const differing = await page.evaluate(
      ([t, fonts]) => {
        const names = new Set<string>();
        const walk = (rules: CSSRuleList) => {
          for (const rule of rules) {
            if (rule instanceof CSSStyleRule) for (const p of rule.style) if (p.startsWith("--psi-")) names.add(p);
            if ("cssRules" in rule) walk((rule as CSSGroupingRule).cssRules);
          }
        };
        for (const sheet of document.styleSheets) walk(sheet.cssRules);
        const html = document.documentElement;
        const scope = document.getElementById("scope")!;
        const read = (el: Element) => {
          const s = getComputedStyle(el);
          // The site's bundled sheets are minified and the generated ones are not, so the same
          // value is written two ways: ".75rem" and "0.75rem", "oklch(25% ..)" and "oklch(.25 ..)",
          // ".15s" and "150ms". Write each the short way before comparing; nothing else is touched.
          const same = (v: string) =>
            v
              .trim()
              .replace(/(?<![\d.])0\./g, ".")
              .replace(/oklch\((\d+(?:\.\d+)?)%/g, (_, l) => `oklch(${String(+l / 100).replace(/^0\./, ".")}`)
              .replace(/(?<![\w.-])(\d+(?:\.\d+)?)ms\b/g, (_, ms) => `${String(+ms / 1000).replace(/^0\./, ".")}s`);
          return new Map([...names].map((n) => [n, same(s.getPropertyValue(n))]));
        };
        html.dataset.psiTheme = t;
        const asPage = read(html);
        html.dataset.psiTheme = "light";
        const asScope = read(scope);
        if (names.size < 400) throw new Error(`only ${names.size} tokens found`);
        return [...names]
          .filter((n) => !fonts.includes(n) && asPage.get(n) !== asScope.get(n))
          .map((n) => `${n}: page ${asPage.get(n)}, scope ${asScope.get(n)}`);
      },
      [theme, FONT_ROLES] as const,
    );
    expect(differing).toEqual([]);
  });
}

test("a specimen that needs JavaScript gets it", async ({ page }) => {
  await page.goto(URL, { waitUntil: "networkidle" });
  const box = page.locator('[data-cell="checkbox/+indeterminate"] input');
  await box.scrollIntoViewIfNeeded();
  await expect.poll(() => box.evaluate((n: HTMLInputElement) => n.indeterminate)).toBe(true);
});

test("an extra sits under the column of its own value", async ({ page }) => {
  await page.goto(URL, { waitUntil: "networkidle" });
  const button = page.locator("section", { has: page.locator("#button") });
  const head = await button.locator('[data-head="32"]').evaluate((n) => n.getBoundingClientRect().left);
  const disabled = await button.locator('[data-cell="button/+disabled"]').evaluate((n) => n.getBoundingClientRect().left);
  expect(disabled).toBe(head);
});

test("nothing inside a specimen takes focus, and the page logs no errors", async ({ page }) => {
  const errors: string[] = [];
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  page.on("pageerror", (e) => errors.push(String(e)));
  await page.goto(URL, { waitUntil: "networkidle" });
  const live = await page.locator("[data-cell]").evaluateAll((cells) => cells.filter((c) => !c.querySelector("[inert], iframe")).length);
  expect(live).toBe(0);
  const frames = await page.locator("#explore-wall iframe").evaluateAll((els) => els.map((e) => (e as HTMLIFrameElement).tabIndex));
  expect(frames.length, "the wall has frames").toBeGreaterThan(0);
  expect(frames.filter((t) => t >= 0)).toEqual([]);
  expect(errors).toEqual([]);
});

test("the page has no docs sidebar, and its Menu drawer has no Open navigation", async ({ page }) => {
  await page.goto(URL, { waitUntil: "networkidle" });
  // AppShell always draws its sidebar element. With no nav it is hidden, empty and has no toggle.
  await expect(page.locator("#docs-sidebar")).toBeHidden();
  await expect(page.locator("#docs-sidebar > *")).toHaveCount(0);
  await expect(page.locator('[aria-controls="docs-sidebar"]')).toHaveCount(0);
  await page.setViewportSize({ width: 375, height: 800 });
  await page.getByRole("button", { name: "Menu" }).click();
  await expect(page.getByRole("dialog", { name: "Menu" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Open navigation" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Close navigation" })).toHaveCount(0);
});

test.describe("without JavaScript", () => {
  test.use({ javaScriptEnabled: false });

  test("the whole wall is there, and no dead controls", async ({ page }) => {
    await page.goto(URL);
    expect(await page.locator("#explore-wall h2").count()).toBeGreaterThanOrEqual(39);
    await expect(page.locator('[data-cell="button/accent/32"] button')).toBeAttached();
    await expect(page.getByRole("search", { name: "Filter specimens" })).toHaveCount(0);
  });
});

test("the page's HTML stays within its size", async ({ request }) => {
  const size = gzipSync(await (await request.get(URL)).body()).length;
  console.log(`explore HTML, gzipped: ${size}`);
  expect(size).toBeLessThan(BUDGET);
});
