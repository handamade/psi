import { test, expect, type Page } from "@playwright/test";

/** D215 — one token for the disabled look. A theme may set
 * --psi-disabled-opacity, so every control Psi fades has to follow. At the
 * default all of them read 0.4, as they did when each wrote it out. */

async function open(page: Page, id: string) {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(`/iframe.html?id=components-${id}&globals=theme:light`, { waitUntil: "networkidle" });
}

const set = (page: Page, value: string) =>
  page.evaluate((v) => document.documentElement.style.setProperty("--psi-disabled-opacity", v), value);

for (const { what, story, off, count } of [
  { what: "Button", story: "button--aria-disabled", off: "#storybook-root :is(button, a)", count: 17 },
  { what: "IconButton", story: "iconbutton--aria-disabled", off: "#storybook-root button", count: 8 },
  { what: "Chip", story: "chip--disabled", off: "#storybook-root button", count: 3 },
  { what: "Input", story: "input--states", off: "input:disabled", count: 1 },
  { what: "Input with a suffix", story: "input--prefix-and-suffix", off: "[data-psi-input-box]:has(input:disabled)", count: 1 },
  { what: "NumberInput", story: "numberinput--states", off: "[data-psi-number-input]:has(input:disabled)", count: 1 },
  { what: "FileInput", story: "fileinput--states", off: "div:has(> input[type=file]:disabled)", count: 2 },
  { what: "Select", story: "select--disabled", off: "select:disabled", count: 1 },
  { what: "Combobox", story: "combobox--error-and-disabled", off: "[data-psi-combobox]:has(input:disabled)", count: 2 },
  { what: "Checkbox", story: "checkbox--states", off: "label:has(input:disabled)", count: 2 },
  { what: "Radio", story: "radiogroup--in-field", off: "label:has(input:disabled)", count: 1 },
  { what: "Switch", story: "switch--states", off: "label:has(input:disabled)", count: 2 },
  { what: "the action of a Card", story: "card--pressable", off: "button:disabled", count: 1 },
  { what: ".psi-control", story: "field--file-input", off: ".psi-control:has(input:disabled)", count: 3 },
]) {
  test(`${what} takes its disabled look from the token @interaction`, async ({ page }) => {
    await open(page, story);
    const parts = page.locator(off).filter({ visible: true });
    await expect(parts).toHaveCount(count);
    const looks = () => parts.evaluateAll((els) => [...new Set(els.map((el) => getComputedStyle(el).opacity))]);
    expect(await looks()).toEqual(["0.4"]);
    await set(page, "0.65");
    expect(await looks()).toEqual(["0.65"]);
  });
}

test("Textarea takes its disabled look from the token @interaction", async ({ page }) => {
  await open(page, "textarea--plain");
  const area = page.locator("textarea").first();
  await area.evaluate((el: HTMLTextAreaElement) => { el.disabled = true; }); // no story has one
  await expect(area).toHaveCSS("opacity", "0.4");
  await set(page, "0.65");
  await expect(area).toHaveCSS("opacity", "0.65");
});

// Opacity fades the ring with the control, so a focused one never shows less
// than 0.7 of itself (D179), and never less than it does without focus.
for (const story of ["button--aria-disabled", "iconbutton--aria-disabled", "chip--disabled"]) {
  test(`${story}: a focused one that is off keeps its ring readable @interaction`, async ({ page }) => {
    await open(page, story);
    await page.keyboard.press("Tab");
    const focused = page.locator('[aria-disabled="true"]:focus-visible');
    await expect(focused).toHaveCSS("opacity", "0.7");
    await set(page, "0.2");
    await expect(focused).toHaveCSS("opacity", "0.7");
    await set(page, "0.85");
    await expect(focused).toHaveCSS("opacity", "0.85");
  });
}
