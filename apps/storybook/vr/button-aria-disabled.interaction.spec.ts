import { test, expect, type Page } from "@playwright/test";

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
    await page.emulateMedia({ forcedColors: "active", reducedMotion: "reduce" });
    await page.goto(story(`components-${component}--aria-disabled`), { waitUntil: "networkidle" });
    const colour = (rows: string[][]) => rows.map((r) => r.slice(0, 3));
    expect(colour(await looks(page, "aria-disabled"))).toEqual(colour(await looks(page, "disabled")));
  });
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
