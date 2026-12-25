import { test, expect, type Page } from "@playwright/test";
import { notIn, NO_FORCED_COLOURS, FORCED_BY_FIREFOX } from "./engines";

/** D179 — aria-disabled on Button and IconButton: the look of `disabled`, with
 * focus kept and the press blocked. jsdom applies no component CSS, so the look
 * and the transitions are read here. No screenshots. */

const story = (id: string) => `/iframe.html?id=${id}&globals=theme:light`;

const LOOK = ["opacity", "cursor", "color", "backgroundColor", "borderTopColor"] as const;
const looks = (page: Page, row: string) =>
  page.getByTestId(row).locator("button").evaluateAll(
    (els, props) => els.map((el) => props.map((p) => getComputedStyle(el)[p as "color"])),
    [...LOOK],
  );

for (const component of ["button", "iconbutton"]) {
  test(`${component}: aria-disabled looks like disabled at rest and under the pointer @interaction`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto(story(`components-${component}--aria-disabled`), { waitUntil: "networkidle" });
    const disabled = await looks(page, "disabled");
    expect(disabled[0]![0]).toBe("0.4");
    expect(await looks(page, "aria-disabled")).toEqual(disabled);

    const buttons = page.getByTestId("aria-disabled").locator("button");
    for (let i = 0; i < disabled.length; i++) {
      await buttons.nth(i).hover();
      await page.mouse.down();
      expect((await looks(page, "aria-disabled"))[i]).toEqual(disabled[i]);
      await page.mouse.up();
    }
  });

  test(`${component}: aria-disabled looks like disabled in forced colours @interaction`, async ({ page }) => {
    notIn(["webkit"], NO_FORCED_COLOURS);
    notIn(["firefox"], FORCED_BY_FIREFOX);
    await page.emulateMedia({ forcedColors: "active", reducedMotion: "reduce" });
    await page.goto(story(`components-${component}--aria-disabled`), { waitUntil: "networkidle" });
    expect(await looks(page, "aria-disabled")).toEqual(await looks(page, "disabled"));
  });
}

/** The ring's contrast with the page, once the button's opacity has faded it. */
const ringContrast = (page: Page, row: string) =>
  page.getByTestId(row).locator("button").first().evaluate((el) => {
    const rgba = (colour: string) => {
      const ctx = document.createElement("canvas").getContext("2d", { willReadFrequently: true })!;
      ctx.fillStyle = colour;
      ctx.fillRect(0, 0, 1, 1);
      return [...ctx.getImageData(0, 0, 1, 1).data];
    };
    let host: Element | null = el.parentElement;
    while (host && rgba(getComputedStyle(host).backgroundColor)[3] === 0) host = host.parentElement;
    const back = rgba(getComputedStyle(host!).backgroundColor);
    const style = getComputedStyle(el);
    const alpha = Number(style.opacity);
    const ring = rgba(style.outlineColor).map((v, i) => alpha * v + (1 - alpha) * back[i]!);
    const lum = (c: number[]) => {
      const [r, g, b] = c.slice(0, 3).map((v) => (v / 255 <= 0.03928 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4));
      return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
    };
    const [hi, lo] = [lum(ring), lum(back)].sort((a, b) => b - a);
    return { focused: el.matches(":focus-visible"), width: style.outlineWidth, alpha, contrast: (hi! + 0.05) / (lo! + 0.05) };
  });

for (const theme of ["light", "dark", "ember", "acme"]) {
  for (const component of ["button", "iconbutton"]) {
    test(`${component} in ${theme}: the focus ring of an aria-disabled button clears 3:1 @interaction`, async ({ page }) => {
      await page.goto(`/iframe.html?id=components-${component}--aria-disabled&globals=theme:${theme}`, { waitUntil: "networkidle" });
      await page.keyboard.press("Tab");
      const ring = await ringContrast(page, "aria-disabled");
      expect(ring.focused).toBe(true);
      expect(ring.width).toBe("2px");
      expect(ring.contrast).toBeGreaterThanOrEqual(3);
      expect(ring.alpha).toBeLessThan(1); // still faded: it is off
    });
  }
}

test("the button and the link are tab stops, and Enter leaves the page where it is @interaction", async ({ page }) => {
  await page.goto(story("components-button--aria-disabled"), { waitUntil: "networkidle" });
  const url = page.url();
  for (let i = 0; i < 9; i++) await page.keyboard.press("Tab");
  const link = page.getByRole("link", { name: "A link that is off" });
  await expect(link).toBeFocused();
  await page.keyboard.press("Enter");
  // force: Playwright itself waits for an aria-disabled element to be enabled.
  await link.click({ force: true });
  await link.click({ button: "middle", force: true });
  // A navigation or a new tab arrives after the click: give either time to.
  await page.waitForTimeout(300);
  expect(page.url()).toBe(url);
  expect(page.context().pages()).toHaveLength(1);
});

test("a form is not submitted by its aria-disabled button, by pointer or by Enter in a field @interaction", async ({ page }) => {
  await page.goto(story("components-button--aria-disabled"), { waitUntil: "networkidle" });
  // The story's own button, moved into a form: Button's handler, the browser's submission.
  await page.evaluate(() => {
    const w = window as unknown as { submits: number };
    w.submits = 0;
    const root = document.querySelector("[data-testid=aria-disabled]")!;
    const form = document.createElement("form");
    root.before(form);
    const input = document.createElement("input");
    form.append(input, root);
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      w.submits++;
    });
  });
  await page.locator("form input").press("Enter");
  await page.locator("form button").first().click({ force: true });
  expect(await page.evaluate(() => (window as unknown as { submits: number }).submits)).toBe(0);
});

test("--psi-motion-feedback-duration: 0s around live content stops the colour transition @interaction", async ({ page }) => {
  await page.goto(story("components-button--accent"), { waitUntil: "networkidle" });
  const runs = (duration: string | null) =>
    page.evaluate(async (value) => {
      const button = document.querySelector<HTMLElement>("#storybook-root button")!;
      const parent = button.parentElement!;
      if (value) parent.style.setProperty("--psi-motion-feedback-duration", value);
      let count = 0;
      const onRun = () => count++;
      button.addEventListener("transitionrun", onRun);
      const frame = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      await frame();
      for (const colour of ["rgb(10, 80, 10)", "rgb(120, 10, 10)"]) {
        button.style.backgroundColor = colour;
        await frame();
      }
      button.removeEventListener("transitionrun", onRun);
      return count;
    }, duration);
  expect(await runs(null)).toBeGreaterThan(0);
  expect(await runs("0s")).toBe(0);
});
