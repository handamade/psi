import { test, expect } from "@playwright/test";
import type { Page } from "@playwright/test";

/** D228: what the Forms and the Focus guide promise of the examples they quote,
 * and the date-range-filter pattern. jsdom does no layout and moves the focus
 * only when asked, so all of it is tried in a browser. */

const open = (page: Page, id: string) =>
  page.goto(`/iframe.html?id=patterns-${id}&globals=theme:light`, { waitUntil: "networkidle" });
const button = (page: Page, name: string | RegExp) => page.getByRole("button", { name });
const top = async (page: Page, selector: string) => (await page.locator(selector).boundingBox())!.y;

test.describe("a field that depends on another", () => {
  const kind = (page: Page) => page.getByLabel("Done by");
  const id = (page: Page) => page.getByLabel("ID", { exact: true });
  const sent = (page: Page) => page.getByText(/^Sent:/);

  test("comes right after it, leaves the focus where it is, and is the next stop of Tab @interaction", async ({ page }) => {
    await open(page, "recipes--a-field-that-depends-on-another");
    await expect(id(page)).toHaveCount(0);
    const before = (await button(page, "Find").boundingBox())!;
    await kind(page).focus();
    await kind(page).selectOption("user");
    await expect(id(page)).toBeVisible();
    await expect(kind(page)).toBeFocused();
    // Find moves along the row by the field and the gap, and stays on the control line.
    const after = (await button(page, "Find").boundingBox())!;
    expect(after.x - before.x).toBe(212);
    expect(after.y).toBe(before.y);
    expect(await top(page, "#storybook-root form input")).toBe(after.y);
    await page.keyboard.press("Tab");
    await expect(id(page)).toBeFocused();
  });

  test("keeps its text while it is hidden, and its value is not sent @interaction", async ({ page }) => {
    await open(page, "recipes--a-field-that-depends-on-another");
    await kind(page).selectOption("user");
    await id(page).fill("U-42");
    await page.keyboard.press("Enter");
    await expect(sent(page)).toHaveText('Sent: {"kind":"user","actorId":"U-42"}');
    await kind(page).focus();
    await kind(page).selectOption("system");
    await expect(id(page)).toHaveCount(0);
    await expect(kind(page)).toBeFocused();
    await button(page, "Find").click();
    await expect(sent(page)).toHaveText('Sent: {"kind":"system"}');
    // Past the kind without an ID and on to another that has one, as the arrow keys go.
    await kind(page).selectOption("client");
    await expect(id(page)).toHaveValue("U-42");
  });

  test("on a narrow screen Find goes under it, still on its line @interaction", async ({ page }) => {
    await page.setViewportSize({ width: 460, height: 600 });
    await open(page, "recipes--a-field-that-depends-on-another");
    await kind(page).selectOption("user");
    expect(await top(page, "#storybook-root form input")).toBe((await button(page, "Find").boundingBox())!.y);
  });
});

for (const how of ["mouse", "keyboard"] as const) {
  test(`Clear filters empties a number and a date that cannot be read, by ${how}, each time @interaction`, async ({ page }) => {
    await open(page, "recipes--clear-filters-that-cannot-be-read");
    const amount = page.getByRole("textbox", { name: "Smallest amount" });
    const due = page.getByRole("textbox", { name: "Due by" });
    for (let round = 0; round < 2; round++) {
      await amount.fill("1,5x");
      await due.fill("31/02/2026");
      await page.getByRole("searchbox").focus();
      await expect(page.getByText("Enter a number, 0 or more.")).toBeVisible();
      await expect(page.getByText("Enter a real date.")).toBeVisible();
      await expect(page.getByText("Smallest amount: any. Due by: any day.")).toBeVisible();
      if (how === "mouse") await button(page, "Clear filters").click();
      else {
        await button(page, "Clear filters").focus();
        await page.keyboard.press("Enter");
        await expect(button(page, "Clear filters")).toBeFocused();
      }
      await expect(amount).toHaveValue("");
      await expect(due).toHaveValue("");
      await expect(page.locator("#storybook-root [aria-invalid=true]")).toHaveCount(0);
      await expect(page.getByText(/^Enter a/)).toHaveCount(0);
    }
  });
}

test.describe("a busy button that leaves with its bar", () => {
  const approve = (page: Page) => button(page, "Approve selected");
  const box = (page: Page, vendor: string) => page.getByRole("checkbox", { name: vendor });
  const caption = (page: Page) => page.locator("#storybook-root caption");
  /** The page's clock stands still, so the work ends when `finish` says so,
   * and the reader's steps come before it on a slow machine too. */
  const start = async (page: Page) => {
    await page.clock.install();
    await open(page, "recipes--a-busy-button-that-leaves");
    await page.clock.pauseAt(Date.now() + 60_000);
    await box(page, "Birch").focus();
    await page.keyboard.press("Space");
    await approve(page).focus();
    await page.keyboard.press("Enter");
    await expect(approve(page)).toHaveAttribute("aria-disabled", "true");
    await expect(approve(page)).toBeFocused();
  };
  const finish = async (page: Page) => {
    await expect(approve(page)).toHaveAttribute("aria-disabled", "true");
    await page.clock.runFor(2000);
  };

  test("the focus goes to the caption when it was on the button @interaction", async ({ page }) => {
    await start(page);
    await finish(page);
    await expect(approve(page)).toHaveCount(0);
    await expect(caption(page)).toBeFocused();
    await expect(caption(page)).toHaveText(/^Payouts to approve\s*3$/);
  });

  test("a reader who has moved on keeps the focus @interaction", async ({ page }) => {
    await start(page);
    await box(page, "Dune").focus();
    await finish(page);
    await expect(approve(page)).toHaveCount(0);
    await expect(box(page, "Dune")).toBeFocused();
  });

  test("a row chosen in the meantime keeps the bar, and the focus on the button @interaction", async ({ page }) => {
    await start(page);
    await box(page, "Dune").focus();
    await page.keyboard.press("Space");
    await approve(page).focus();
    await finish(page);
    await expect(box(page, "Birch")).toHaveCount(0);
    await expect(page.getByText("1 selected")).toBeVisible();
    await expect(approve(page)).toBeFocused();
    await expect(approve(page)).not.toHaveAttribute("aria-disabled", "true");
  });
});

test.describe("date-range-filter", () => {
  const start = (page: Page) => page.locator("[data-psi-date-start]");
  const end = (page: Page) => page.locator("[data-psi-date-end]");
  const rows = (page: Page) => page.locator("#storybook-root tbody tr");

  test("narrows the list as the period changes, and keeps it while there is a problem @interaction", async ({ page }) => {
    await open(page, "presets--date-range-filter");
    // No end: from 6 November on.
    await expect(rows(page)).toHaveCount(2);
    await end(page).fill("11/05/2026");
    await page.keyboard.press("Tab");
    await expect(page.getByText("The end is before the start.")).toBeVisible();
    await expect(rows(page)).toHaveCount(2);
    await end(page).fill("11/06/2026");
    await expect(rows(page)).toHaveCount(1);
    await end(page).fill("31/99/x");
    await page.keyboard.press("Tab");
    await expect(page.getByText("Enter a real date: day, month and year.")).toBeVisible();
    await expect(rows(page)).toHaveCount(1);
  });

  test("a quick choice stands on the field's line, fills it, takes the error away and keeps the focus @interaction", async ({ page }) => {
    await open(page, "presets--date-range-filter");
    const choice = button(page, "Last 7 days");
    const [field, chosen] = [(await page.locator("[data-psi-date-range-picker]").boundingBox())!, (await choice.boundingBox())!];
    expect(chosen.y + chosen.height / 2).toBe(field.y + field.height / 2);
    await end(page).fill("31/99/x");
    await choice.focus();
    await page.keyboard.press("Enter");
    await expect(choice).toBeFocused();
    await expect(end(page)).toHaveValue(/^\d\d\/\d\d\/\d{4}$/);
    await expect(page.getByText(/^Enter a real date/)).toHaveCount(0);
    await expect(page.locator("#storybook-root [aria-invalid=true]")).toHaveCount(0);
    await button(page, /^Clear/).click();
    await expect(start(page)).toHaveValue("");
    await expect(rows(page)).toHaveCount(3);
  });
});
