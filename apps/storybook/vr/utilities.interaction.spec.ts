import { test, expect, type Page } from "@playwright/test";

/** D179 — .psi-popup, .psi-focus-ring and .psi-focus-ring-inset as a browser
 * draws them, and one ring, not two, around a wrapped input in forced colours.
 * No screenshots. */

const story = (id: string, theme = "light") => `/iframe.html?id=${id}&globals=theme:${theme}`;

const surface = (page: Page, selector: string) =>
  page.locator(selector).first().evaluate((el) => {
    const cs = getComputedStyle(el);
    return Object.fromEntries(
      ["paddingTop", "paddingLeft", "borderTopWidth", "borderTopStyle", "borderTopColor", "borderTopLeftRadius", "backgroundColor", "color", "boxShadow"].map(
        (p) => [p, cs[p as "color"]],
      ),
    );
  });

for (const theme of ["light", "dark", "ember"]) {
  test(`.psi-popup is Menu's surface in ${theme} @interaction`, async ({ page }) => {
    await page.goto(story("components-menu--default", theme), { waitUntil: "networkidle" });
    const menu = await surface(page, "[data-psi-menu]");
    expect(menu.boxShadow).not.toBe("none");
    await page.goto(story("foundations-utilities--popup", theme), { waitUntil: "networkidle" });
    expect(await surface(page, ".psi-popup")).toEqual(menu);
  });
}

test("the ring utilities draw nothing at rest, and the shared ring outside or inside on keyboard focus @interaction", async ({ page }) => {
  await page.goto(story("foundations-utilities--focus-ring"), { waitUntil: "networkidle" });
  for (const [selector, offset] of [[".psi-focus-ring", "2px"], [".psi-focus-ring-inset", "-2px"]] as const) {
    const el = page.locator(selector);
    await expect(el).toHaveCSS("outline-style", "none");
    await page.keyboard.press("Tab");
    await expect(el).toBeFocused();
    await expect(el).toHaveCSS("outline-style", "solid");
    await expect(el).toHaveCSS("outline-width", "2px");
    await expect(el).toHaveCSS("outline-offset", offset);
  }
});

for (const [name, id, input, box] of [
  [".psi-control", "components-field--control-box", ".psi-control-input", ".psi-control"],
  ["Combobox", "components-combobox--default", "input[role=combobox]", "[data-psi-combobox]"],
] as const) {
  test(`${name} draws one ring in forced colours, on the box @interaction`, async ({ page }) => {
    await page.emulateMedia({ forcedColors: "active", reducedMotion: "reduce" });
    await page.goto(story(id), { waitUntil: "networkidle" });
    await page.keyboard.press("Tab");
    await expect(page.locator(input).first()).toBeFocused();
    await expect(page.locator(input).first()).toHaveCSS("outline-style", "none");
    await expect(page.locator(box).first()).toHaveCSS("outline-style", "solid");
  });
}

test("a Menu is named by its trigger in the browser's accessibility tree @interaction", async ({ page }) => {
  await page.goto(story("components-menu--named-by-trigger"), { waitUntil: "networkidle" });
  await expect(page.getByRole("menu", { name: "Project actions" })).toBeVisible();
});
