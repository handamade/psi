import { readFileSync } from "node:fs";
import { test, expect, type Page } from "@playwright/test";
import { deriveTheme, isBrandVector, parsePrompt } from "@handamade/psi-tokens/generate";

import { BASE, runAxe } from "./helpers";

/** D236: the color map, and a combination that becomes a theme. */

const PATH = `${BASE}/docs/color-map/`;
const map = (page: Page) => page.getByRole("table", { name: /^Colors by hue/ });
const swatch = (page: Page, name: string) => map(page).getByRole("button", { name: new RegExp(`^${name} to 1, `) });
const chosen = (page: Page) => page.getByRole("group", { name: "Chosen color" });
const back = (page: Page) => chosen(page).getByRole("button", { name: "Back to Psi’s colors" });
const fill = (page: Page) => page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue("--psi-fill-accent").trim());
const stored = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem("psi-brand") ?? "null")?.vector ?? null);
const open = (page: Page, path = PATH) => page.goto(path, { waitUntil: "networkidle" });

test.beforeEach(({ page }) => page.emulateMedia({ colorScheme: "light" }));

test("a pressed swatch is the page's brand, on every page, until it is taken off", async ({ page }) => {
  await open(page);
  const own = await fill(page);
  await expect(back(page)).toHaveAttribute("aria-disabled", "true");
  await swatch(page, "Violet, 4.5").click();
  await expect.poll(() => fill(page)).toBe("#7653dc");
  await expect(swatch(page, "Violet, 4.5")).toHaveAttribute("aria-pressed", "true");
  await expect(chosen(page)).toContainText("This page wears Violet 4.5.");
  expect(isBrandVector(await stored(page))).toBe(true);

  for (const path of ["/docs/", "/", "/docs/color-map/"]) {
    await open(page, `${BASE}${path}`);
    expect(await fill(page), path).toBe("#7653dc");
  }
  // The bar opens on what the page wears.
  await expect(chosen(page)).toContainText("Violet 4.5");
  await back(page).click();
  await expect.poll(() => fill(page)).toBe(own);
  expect(await stored(page)).toBeNull();
  await expect(back(page)).toBeFocused();
  await expect(map(page).locator('[aria-pressed="true"]')).toHaveCount(0);
});

test("pressed again, a swatch is taken off", async ({ page }) => {
  await open(page);
  const own = await fill(page);
  await swatch(page, "Teal, 7").click();
  await expect.poll(() => fill(page)).toBe("#00595d");
  await swatch(page, "Teal, 7").click();
  await expect.poll(() => fill(page)).toBe(own);
});

test("pressed again while the new colors still spread, it goes back", async ({ page }) => {
  await open(page);
  const own = await fill(page);
  await page.addStyleTag({ content: ":root { --psi-duration-600: 6s !important; }" });
  const box = (await swatch(page, "Red, 4.5").boundingBox())!;
  // As a hand does it: under the spread, no element can be hit.
  const press = () => page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  await press();
  await expect.poll(() => fill(page)).toBe("#cf2840");
  await press();
  await press();
  await press();
  await expect.poll(() => fill(page), { timeout: 10_000 }).toBe(own);
  expect(await stored(page)).toBeNull();
  await expect(map(page).locator('[aria-pressed="true"]')).toHaveCount(0);
});

test("says what a color that cannot be a button became", async ({ page }) => {
  await open(page);
  await swatch(page, "Lime, 1\\.25").click();
  await expect(chosen(page)).toContainText("This page wears Lime 1.25. #dede00 cannot be a button here");
  const buttons = await fill(page);
  expect(buttons).not.toBe("#dede00");
  await expect(chosen(page)).toContainText(`so its buttons are ${buttons}.`);
});

test("a color is worn where nothing can be stored, and follows the mode", async ({ page }) => {
  await page.addInitScript(() => {
    for (const name of ["getItem", "setItem", "removeItem"] as const) Storage.prototype[name] = () => { throw new Error("blocked"); };
  });
  await open(page);
  await swatch(page, "Lime, 1\\.25").click();
  await expect(chosen(page)).toContainText("cannot be a button here");
  const paper = () => page.evaluate(() => document.documentElement.style.getPropertyValue("--psi-bg-primary"));
  const light = await paper();
  await page.getByRole("button", { name: "Colour mode: system" }).click();
  await page.getByRole("menuitemradio", { name: "Dark" }).click();
  await expect.poll(paper).not.toBe(light);
  await back(page).click();
  await expect.poll(paper).toBe("");
});

test("a theme from the home page is not taken for a combination or a swatch of its name", async ({ page }) => {
  for (const prompt of ["night ferry", "red 7 on light"]) {
    const pair = deriveTheme(parsePrompt(prompt));
    await open(page);
    await page.evaluate((b) => localStorage.setItem("psi-brand", b), JSON.stringify({ vector: pair.vector, caches: { light: pair.light.customProperties, dark: pair.dark.customProperties } }));
    await page.reload({ waitUntil: "networkidle" });
    await expect(chosen(page)).toContainText("This page wears a theme from the home page.");
    await expect(map(page).locator('[aria-pressed="true"]')).toHaveCount(0);
  }
});

test("follows the page's color mode, values and all, and the brand comes along", async ({ page }) => {
  await open(page);
  await swatch(page, "Blue, 7").click();
  await expect.poll(() => stored(page)).not.toBeNull();
  await page.getByRole("button", { name: "Colour mode: system" }).click();
  await page.getByRole("menuitemradio", { name: "Dark" }).click();
  await expect(map(page).getByRole("button", { name: "Blue, 7 to 1, #5c9aff" })).toHaveCSS("background-color", "rgb(92, 154, 255)");
  await expect(chosen(page)).toContainText("on the dark page");
  await expect(chosen(page)).toContainText("This page wears Blue 7 from the light map.");
  const kept = await page.evaluate(() => JSON.parse(localStorage.getItem("psi-brand")!).caches.dark["--psi-fill-accent"]);
  await expect.poll(() => fill(page)).toBe(kept);
});

test("is right in the dark before scripts run", async ({ browser }) => {
  const context = await browser.newContext({ colorScheme: "dark" });
  const page = await context.newPage();
  // Only the page's own script in its head, which sets the mode.
  await page.route(/\.js$/, (route) => route.abort());
  await page.goto(PATH);
  await expect(page.locator(".color-swatch").first()).toHaveCSS("background-color", "rgb(79, 0, 14)");
  await expect(page.locator(".color-map-plate")).toHaveCSS("background-color", "rgb(8, 12, 15)");
  await context.close();
});

test("is one Tab stop, and the arrow keys go through it", async ({ page }) => {
  await open(page);
  expect(await map(page).getByRole("button").count()).toBe(84);
  await expect(map(page).locator('button[tabindex="0"]')).toHaveCount(1);
  await map(page).locator('button[tabindex="0"]').focus();
  await page.keyboard.press("Control+Home");
  await expect(swatch(page, "Red, 1\\.25")).toBeFocused();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowDown");
  await expect(swatch(page, "Orange, 1\\.8")).toBeFocused();
  await expect(chosen(page)).toContainText("Orange 1.8");
  await page.keyboard.press("End");
  await expect(swatch(page, "Orange, 14")).toBeFocused();
  // Looking is not choosing.
  expect(await stored(page)).toBeNull();
  await page.keyboard.press("Enter");
  await expect.poll(async () => (await stored(page))?.name).toBe("orange-14-on-light");
  await page.keyboard.press("Tab");
  await expect(chosen(page).getByRole("button", { name: "#3a1600, copy" })).toBeFocused();
  await page.keyboard.press("Shift+Tab");
  await expect(swatch(page, "Orange, 14")).toBeFocused();
});

for (const [width, height] of [[1440, 900], [390, 844]] as const) {
  test(`the focus is never under the bar, at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await open(page);
    await map(page).locator('button[tabindex="0"]').focus();
    await page.keyboard.press("Control+Home");
    for (let row = 0; row < 11; row++) {
      await page.keyboard.press("ArrowDown");
      const free = await page.evaluate(() => {
        const at = document.activeElement!.getBoundingClientRect();
        const top = document.elementFromPoint(at.left + at.width / 2, at.bottom - 2);
        return top === document.activeElement || document.activeElement!.contains(top);
      });
      expect(free, `row ${row + 2}`).toBe(true);
    }
  });
}

test("copies the value, and says so", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await open(page);
  const clip = () => page.evaluate(() => navigator.clipboard.readText());
  await chosen(page).getByRole("button", { name: "#1966e1, copy" }).click();
  await expect.poll(clip).toBe("#1966e1");
  await expect(page.locator("[aria-live]").filter({ hasText: "Copied" })).toHaveCount(1);
  await chosen(page).getByRole("button", { name: /^P3 / }).click();
  await expect.poll(clip).toMatch(/^oklch\([\d. ]+\)$/);
});

test.describe("combinations", () => {
  const pick = (page: Page, name: string) => page.getByRole("group", { name: "Combinations" }).getByRole("button", { name }).click();
  const sample = (page: Page, name: string) => page.getByRole("group", { name, exact: true });

  test("a choice shows both themes on components, and leaves the page as it is", async ({ page }) => {
    await open(page);
    const own = await fill(page);
    await pick(page, "Night ferry");
    const button = (mode: string) => sample(page, `Night ferry, ${mode}`).getByRole("button", { name: "Book a stall" });
    await expect(button("light")).toHaveCSS("background-color", "rgb(174, 97, 0)");
    await expect(button("light")).toHaveCSS("color", "rgb(255, 255, 255)");
    await expect(button("dark")).toHaveCSS("background-color", "rgb(232, 138, 42)");
    // Its own label, dark on an accent that is too light for a white one.
    const label = await button("dark").evaluate((el) => getComputedStyle(el).color.match(/[\d.]+/g)!.map(Number));
    expect(Math.max(...label.slice(0, 3))).toBeLessThan(40);
    expect(await fill(page)).toBe(own);
  });

  test("worn by the page, and taken off", async ({ page }) => {
    await open(page);
    const own = await fill(page);
    await pick(page, "Plum jam");
    await page.getByRole("button", { name: "Wear it on this page" }).click();
    await expect.poll(() => fill(page)).toBe("#1f7a68");
    // The map's words follow, and the map stays on Psi's own page.
    await expect(chosen(page)).toContainText("This page wears Plum jam, a combination.");
    await expect(page.locator(".color-map-plate")).toHaveCSS("background-color", "rgb(236, 239, 242)");
    // Opened again, both parts say what the page wears.
    await page.reload({ waitUntil: "networkidle" });
    await expect(chosen(page)).toContainText("Plum jam");
    await expect(sample(page, "Plum jam, light")).toBeVisible();
    await page.locator(".combination-actions").getByRole("button", { name: "Back to Psi’s colors" }).click();
    await expect.poll(() => fill(page)).toBe(own);
    await expect(page.getByRole("button", { name: "Wear it on this page" })).toBeFocused();
  });

  test("goes home with its stylesheet and its build script", async ({ page, context }) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await open(page);
    await pick(page, "Wet slate");
    const [file] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Download the CSS" }).click()]);
    expect(file.suggestedFilename()).toBe("wet-slate.css");
    const css = readFileSync((await file.path())!, "utf8");
    expect(css).toContain('[data-psi-theme="wet-slate"]');
    expect(css).toContain('[data-psi-theme="wet-slate-dark"]');
    await page.getByRole("button", { name: "Copy the build script" }).click();
    await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toContain('buildThemeCss("wet-slate-dark", dark)');
  });
});

test("a theme from the home page is named as one, and can be taken off here", async ({ page }) => {
  const pair = deriveTheme(parsePrompt("midnight fintech, confident and calm"));
  await page.addInitScript((b) => sessionStorage.getItem("once") ?? (sessionStorage.setItem("once", "1"), localStorage.setItem("psi-brand", b)),
    JSON.stringify({ vector: pair.vector, caches: { light: pair.light.customProperties, dark: pair.dark.customProperties } }));
  await open(page);
  await expect(chosen(page)).toContainText("This page wears a theme from the home page.");
  await back(page).click();
  await expect.poll(() => stored(page)).toBeNull();
});

test("the new colors spread from the swatch, and at once under less motion", async ({ page }) => {
  const circles = () => page.evaluate(() => document.getAnimations().filter((a) => (a as CSSAnimation).animationName === "site-spread").length);
  await open(page);
  await page.addStyleTag({ content: ":root { --psi-duration-600: 6s !important; }" });
  await swatch(page, "Pink, 4.5").click();
  await expect.poll(circles).toBe(1);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await open(page);
  await swatch(page, "Green, 4.5").click();
  expect(await fill(page)).toBe("#247d00");
  expect(await circles()).toBe(0);
});

test("has no axe violations while it wears a swatch or a combination, light and dark, wide and narrow", async ({ page }) => {
  test.setTimeout(120_000);
  await page.emulateMedia({ reducedMotion: "reduce" });
  for (const width of [1440, 390]) {
    await page.setViewportSize({ width, height: 844 });
    for (const colorScheme of ["light", "dark"] as const) {
      await page.emulateMedia({ colorScheme });
      await open(page);
      await swatch(page, "Amber, 3").click();
      expect(await runAxe(page), `${width} ${colorScheme} swatch`).toEqual([]);
      await page.getByRole("group", { name: "Combinations" }).getByRole("button", { name: "Lemon kiosk" }).click();
      await page.getByRole("button", { name: "Wear it on this page" }).click();
      // The components fade between two themes.
      await page.evaluate(() => Promise.all(document.getAnimations().map((a) => a.finished.catch(() => {}))));
      expect(await runAxe(page), `${width} ${colorScheme} combination`).toEqual([]);
      const over = await page.locator("main#main").evaluate((el) => el.scrollWidth - el.clientWidth);
      expect(over, `${width} ${colorScheme}`).toBe(0);
    }
  }
});
