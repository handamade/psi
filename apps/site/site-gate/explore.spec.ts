import { gzipSync } from "node:zlib";
import { test, expect, type Page } from "@playwright/test";

import { THEMES } from "@handamade/psi-docs";

import { BASE, runAxe } from "./helpers";

const URL = `${BASE}/docs/explore/`;
// THEMES is the list the site and the frame route use, so a fifth theme is tested without an edit here.
// Set EXPLORE_EXTRA_THEME=<name> to run the scope test with a theme that has no CSS (it must fail).
const THEME_NAMES: string[] = [...THEMES, ...(process.env.EXPLORE_EXTRA_THEME ? [process.env.EXPLORE_EXTRA_THEME] : [])];
// Four of the five font roles are the only names `scopeRoot` leaves out: the site's own fonts are inherited.
const FONT_ROLES = ["--psi-font-sans", "--psi-font-serif", "--psi-font-mono", "--psi-font-display"];
// Fixed at the measured gzipped size of the built HTML times 1.25, rounded up to the next 1000.
const BUDGET = 42000; // measured 33422 on 2026-12-24, times 1.25: the components added since 2026-12-08, the date pickers among them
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
  await expect(page.getByLabel("Component")).toBeFocused();
});

test("changing the theme or state adds no history entry, and Back leaves the page", async ({ page }) => {
  await page.goto("about:blank");
  await page.goto(URL, { waitUntil: "networkidle" });
  const frameCell = page.locator('[data-cell^="app-shell"]').first();
  await frameCell.scrollIntoViewIfNeeded();
  const handle = await frameCell.locator("iframe").elementHandle();
  const frame = (await handle!.contentFrame())!;
  await frame.waitForSelector("#scope");
  await frame.waitForLoadState("load");
  const scope = () => frame.evaluate(() => [document.getElementById("scope")!.dataset.psiTheme, document.getElementById("scope")!.dataset.psiForce]);
  const length = await page.evaluate(() => history.length);

  await page.getByLabel("Specimen theme").selectOption("dark");
  await page.getByLabel("Specimen theme").selectOption("ember");
  await page.getByLabel("State").selectOption("pressed");
  await expect.poll(scope).toEqual(["ember", "hover active"]);
  expect(await page.evaluate(() => history.length)).toBe(length);
  expect(frame.url()).toContain("/frame/app-shell/");

  await page.goBack();
  await expect.poll(() => page.url()).toBe("about:blank");
});

test("a frame that is still loading when the theme changes ends in the new state", async ({ page }) => {
  await page.goto(URL, { waitUntil: "networkidle" });
  const frameCell = page.locator('[data-cell^="app-shell"]').first();
  const iframe = frameCell.locator("iframe");
  await iframe.scrollIntoViewIfNeeded();
  await page.getByLabel("Specimen theme").selectOption("dark");
  await page.getByLabel("State").selectOption("focus");
  const handle = await iframe.elementHandle();
  const frame = (await handle!.contentFrame())!;
  await expect
    .poll(() => frame.evaluate(() => [document.getElementById("scope")?.dataset.psiTheme, document.getElementById("scope")?.dataset.psiForce]))
    .toEqual(["dark", "focus-visible"]);
});

test("a forced focus skips disabled controls", async ({ page }) => {
  await page.goto(`${URL}?state=focus`, { waitUntil: "networkidle" });
  const outline = (cell: string) =>
    page.locator(`[data-cell="${cell}"] button`).first().evaluate((b) => getComputedStyle(b).outlineStyle);
  expect(await outline("button/+disabled")).toBe("none");
  expect(await outline("button/accent/32")).not.toBe("none");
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
      /** The control's colours, once every transition on it has ended. */
      const look = () =>
        el.evaluate(async (node) => {
          await Promise.allSettled(node.getAnimations().map((animation) => animation.finished));
          const s = getComputedStyle(node);
          return [s.backgroundColor, s.color, s.borderColor, s.boxShadow, s.outlineStyle, s.outlineColor, s.outlineWidth];
        });
      /** The browser takes the pointer's new place in at its next frame, which on a busy machine can be late. */
      const hovered = (on: boolean) => expect.poll(() => el.evaluate((node) => node.matches(":hover"))).toBe(on);
      const force = (value: string) =>
        page.locator("[data-explore-scope]").evaluateAll((els, v) => els.forEach((e) => ((e as HTMLElement).dataset.psiForce = v)), value);
      // The wall is inert; only a live control can be hovered and focused.
      await page.locator(`[data-cell="${cell}"] .explore-specimen`).evaluate((n) => n.removeAttribute("inert"));
      const rest = await look();

      await el.hover();
      await hovered(true);
      const hover = await look();
      await page.mouse.move(0, 0);
      await hovered(false);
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

for (const theme of THEME_NAMES) {
  test(`a ${theme} scope has the tokens of a ${theme} page`, async ({ page }) => {
    await page.goto(`${BASE}/docs/explore/frame/app-shell/0/?theme=${theme}`, { waitUntil: "networkidle" });
    const result = await page.evaluate(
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
        const asLight = read(html);
        const asScope = read(scope);
        return {
          // A theme with no CSS on the page reads empty here, and so does the scope: equal, and wrong.
          filled: [...names].filter((n) => asPage.get(n) !== "").length,
          names: names.size,
          unlike: [...names].filter((n) => asPage.get(n) !== asLight.get(n)).length,
          differing: [...names]
            .filter((n) => !fonts.includes(n) && asPage.get(n) !== asScope.get(n))
            .map((n) => `${n}: page ${asPage.get(n)}, scope ${asScope.get(n)}`),
        };
      },
      [theme, FONT_ROLES] as const,
    );
    expect(result.filled, `the page reads a value for ${result.filled} of ${result.names} token names; does ${theme} have CSS?`).toBeGreaterThan(400);
    if (theme !== "light") expect(result.unlike, `${theme} reads the same as light in every token`).toBeGreaterThan(0);
    expect(result.differing).toEqual([]);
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
  expect(
    size,
    `the page grew past ${BUDGET}: measure it again, and if the growth is deliberate raise BUDGET to the new size times 1.25, rounded up to the next 1000`,
  ).toBeLessThan(BUDGET);
});
