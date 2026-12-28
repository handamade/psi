import { test, expect } from "@playwright/test";
import type { Locator, Page } from "@playwright/test";
import { belowAnchorFloor } from "./below-anchor-floor.js";
import { engine } from "./engines";
import { settled } from "./settled";

/** D198: what jsdom cannot see of a popover: geometry, the top layer, and how
 * a real browser orders a press, a focus move and an Escape. */

const open = (page: Page, id: string) =>
  page.goto(`/iframe.html?id=components-popover--${id}&globals=theme:light`, { waitUntil: "networkidle" });

const panel = (page: Page) => page.locator("[data-psi-popover]").first();
const trigger = (page: Page) => page.locator("[data-psi-popover-trigger] button").first();
const box = async (locator: Locator) => {
  await settled(locator.page());
  const b = (await locator.boundingBox())!;
  return { ...b, right: b.x + b.width, bottom: b.y + b.height };
};
/** Change what is around the open popover, then let it be placed again. */
const surround = async (page: Page, css: Partial<Record<string, string>>, attrs: Record<string, string> = {}) => {
  await page.evaluate(
    ([css, attrs]) => {
      const root = document.querySelector<HTMLElement>("#storybook-root")!;
      Object.assign(root.style, css);
      for (const [name, value] of Object.entries(attrs)) root.setAttribute(name, value);
      window.dispatchEvent(new Event("resize"));
    },
    [css, attrs] as const,
  );
  await page.waitForTimeout(100);
};
/** Whether the panel is what is painted at a point 8px inside its last corner. */
const painted = async (page: Page) => {
  await settled(page);
  return panel(page).evaluate((el) => {
    const b = el.getBoundingClientRect();
    return el.contains(document.elementFromPoint(b.right - 8, b.bottom - 8));
  });
};

for (const floor of ["with CSS anchors", "without CSS anchors, stylesheet included"]) {
  test.describe(floor, () => {
    let switchedOff = () => 1;
    test.beforeEach(async ({ page }) => {
      if (floor.startsWith("without")) switchedOff = await belowAnchorFloor(page);
    });
    test.afterEach(() => expect(switchedOff()).toBeGreaterThan(0));

    for (const dir of ["ltr", "rtl"] as const) {
      for (const placement of ["bottom-start", "bottom-end", "top-start", "top-end"] as const) {
        test(`${placement} hangs from that corner of its trigger, ${dir} @interaction`, async ({ page }) => {
          await open(page, `placement-${placement}`);
          await expect(panel(page)).toBeVisible();
          // A part of the page, not the page: the corner follows the part.
          if (dir === "rtl") {
            await surround(page, {}, { dir });
            // In Firefox opened anew, as a popover in such a part is: there it reads
            // the direction as it opens (usePopupPlacement).
            if (engine() === "firefox") {
              await trigger(page).click();
              await expect(panel(page)).toBeHidden();
              await trigger(page).click();
              await expect(panel(page)).toBeVisible();
            }
          }
          const t = await box(trigger(page));
          const p = await box(panel(page));
          if (placement.startsWith("bottom")) expect(p.y - t.bottom).toBeCloseTo(4, 0);
          else expect(t.y - p.bottom).toBeCloseTo(4, 0);
          const left = placement.endsWith("start") === (dir === "ltr");
          // The panel keeps 4px on every side, as Menu does.
          if (left) expect(p.x - t.x).toBeCloseTo(4, 0);
          else expect(t.right - p.right).toBeCloseTo(4, 0);
          expect(p.width).toBeGreaterThan(t.width + 40);
        });
      }
    }

    test("opens above when there is no room below @interaction", async ({ page }) => {
      await page.setViewportSize({ width: 600, height: 500 });
      await open(page, "default");
      await expect(panel(page)).toBeVisible();
      await surround(page, { paddingTop: "400px" });
      await page.evaluate(() => window.scrollTo(0, 0));
      await surround(page, {});
      const t = await box(trigger(page));
      const p = await box(panel(page));
      expect(t.y - p.bottom).toBeCloseTo(4, 0);
      expect(p.x - t.x).toBeCloseTo(4, 0);
    });

    test("longer than the room, it fills the larger side and scrolls to its end @interaction", async ({ page }) => {
      await page.setViewportSize({ width: 600, height: 300 });
      await open(page, "long");
      await expect(panel(page)).toBeVisible();
      const t = await box(trigger(page));
      const p = await box(panel(page));
      expect(p.y - t.bottom).toBeCloseTo(4, 0);
      expect(p.bottom).toBeLessThanOrEqual(300);
      expect(p.bottom).toBeGreaterThan(290);
      await page.getByText("Note 30", { exact: true }).scrollIntoViewIfNeeded();
      expect((await box(page.getByText("Note 30", { exact: true }))).bottom).toBeLessThan(300);
    });

    test("with room to spare it stops at its maximum height, 480px @interaction", async ({ page }) => {
      await page.setViewportSize({ width: 600, height: 900 });
      await open(page, "long");
      await expect(panel(page)).toBeVisible();
      expect((await box(panel(page))).height).toBeCloseTo(480, 0);
    });

    test("in a narrow window a set width gives way @interaction", async ({ page }) => {
      await page.setViewportSize({ width: 280, height: 700 });
      await open(page, "default");
      await expect(panel(page)).toBeVisible();
      const p = await box(panel(page));
      expect(p.x).toBeGreaterThanOrEqual(4);
      // Firefox moves it by its border, not its margin: it may touch the edge.
      expect(p.right).toBeLessThanOrEqual(engine() === "firefox" ? 280 : 276.5);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(280);
    });

    test("near the window's edge text keeps its width, and the panel moves @interaction", async ({ page }) => {
      await page.setViewportSize({ width: 600, height: 400 });
      await open(page, "explanation");
      await expect(panel(page)).toBeVisible();
      await surround(page, { display: "flex", justifyContent: "flex-end" });
      expect((await box(trigger(page))).right).toBeGreaterThan(560);
      const p = await box(panel(page));
      expect(p.width).toBeCloseTo(400, 0);
      expect(p.right).toBeLessThanOrEqual(600);
    });

    test("a box that scrolls does not cut it, and it follows its trigger @interaction", async ({ page }) => {
      await open(page, "default");
      await expect(panel(page)).toBeVisible();
      await surround(page, { height: "80px", overflow: "auto", position: "relative", zIndex: "0" });
      expect(await painted(page)).toBe(true);
      await page.evaluate(() => document.querySelector("#storybook-root")!.scrollTo(0, 10));
      await page.waitForTimeout(100);
      const t = await box(trigger(page));
      expect((await box(panel(page))).y - t.bottom).toBeCloseTo(4, 0);
    });

    test("in a Dialog it reaches past the Dialog's edge and is painted there @interaction", async ({ page }) => {
      await open(page, "in-a-dialog");
      await expect(panel(page)).toBeVisible();
      // Without CSS anchors nothing says that the Dialog's opening animation has
      // moved the trigger since.
      await surround(page, {});
      const t = await box(trigger(page));
      const p = await box(panel(page));
      expect(p.bottom).toBeGreaterThan((await box(page.getByRole("dialog", { name: "Export" }))).bottom);
      expect(p.y - t.bottom).toBeCloseTo(4, 0);
      expect(await painted(page)).toBe(true);
    });
  });
}

test("`width` counts the padding, and compact density tightens it @interaction", async ({ page }) => {
  await open(page, "default");
  await expect(panel(page)).toBeVisible();
  expect((await box(panel(page))).width).toBeCloseTo(320, 0);
  await expect(panel(page)).toHaveCSS("padding-top", "16px");
  await expect(panel(page)).toHaveCSS("font-size", "14px");
  await open(page, "compact");
  await expect(panel(page)).toBeVisible();
  expect((await box(panel(page))).width).toBeCloseTo(240, 0);
  await expect(panel(page)).toHaveCSS("padding-top", "12px");
  await expect(panel(page)).toHaveCSS("font-size", "12px");
});

test.describe("in use", () => {
  const log = (page: Page) => page.getByTestId("log");
  test.beforeEach(async ({ page }) => {
    await open(page, "with-other-parts");
    await page.getByRole("button", { name: "Open", exact: true }).click();
    await expect(page.getByLabel("Name")).toBeFocused();
  });

  test("a press outside closes it and reaches what was pressed, which keeps focus @interaction", async ({ page }) => {
    await page.getByRole("button", { name: /^Outside/ }).click();
    await expect(page.getByRole("button", { name: "Outside 1" })).toBeFocused();
    await expect(panel(page)).toBeHidden();
    await expect(log(page)).toHaveText("outside");
  });

  test("a press on the trigger closes it once, and focus stays there @interaction", async ({ page }) => {
    const button = page.getByRole("button", { name: "Open", exact: true });
    await button.click();
    await expect(panel(page)).toBeHidden();
    await expect(button).toBeFocused();
    await expect(log(page)).toHaveText("trigger");
  });

  test("selecting text from inside to outside leaves it open @interaction", async ({ page }) => {
    const name = page.getByLabel("Name");
    await name.fill("Alexandra");
    const b = await box(name);
    await page.mouse.move(b.x + 40, b.y + 10);
    await page.mouse.down();
    await page.mouse.move(b.right + 200, b.y + 10, { steps: 5 });
    await page.mouse.up();
    await expect(panel(page)).toBeVisible();
    await expect(log(page)).toHaveText("");
  });

  test("Tab goes through it and out to the next control, and it closes @interaction", async ({ page }) => {
    await page.getByRole("button", { name: "Inner" }).focus();
    await page.keyboard.press("Tab");
    await expect(page.getByRole("button", { name: /^Outside/ })).toBeFocused();
    await expect(panel(page)).toBeHidden();
    await expect(log(page)).toHaveText("tab");
  });

  test("Shift Tab goes back to the trigger, and it stays open @interaction", async ({ page }) => {
    await page.keyboard.press("Shift+Tab");
    await expect(page.getByRole("button", { name: "Open", exact: true })).toBeFocused();
    await expect(panel(page)).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(panel(page)).toBeHidden();
    await expect(log(page)).toHaveText("esc");
  });

  test("picking in a Select, a Combobox and a Menu inside leaves it open @interaction", async ({ page }) => {
    await page.getByLabel("Status").selectOption("Paid");
    await page.getByRole("combobox", { name: "City" }).press("ArrowDown");
    await page.getByRole("option", { name: "Vienna" }).click();
    await expect(page.getByRole("combobox", { name: "City" })).toHaveValue("Vienna");
    await page.getByRole("button", { name: "More" }).click();
    await page.getByRole("menuitem", { name: "Duplicate" }).click();
    await expect(page.getByRole("menuitem")).toBeHidden();
    await expect(panel(page)).toBeVisible();
    await expect(log(page)).toHaveText("");
  });

  for (const [part, start, shown] of [
    ["Menu", (page: Page) => page.getByRole("button", { name: "More" }).click(), '[role="menu"]'],
    ["Combobox", (page: Page) => page.getByRole("combobox", { name: "City" }).press("ArrowDown"), "[data-psi-combobox-popup]"],
    ["Tooltip", (page: Page) => page.getByRole("button", { name: "Hinted" }).hover(), '[role="tooltip"]'],
    ["Popover", (page: Page) => page.getByRole("button", { name: "Inner" }).click(), '[aria-label="Inner"][data-psi-popover]'],
  ] as const) {
    test(`Escape closes a ${part} inside first, then the popover @interaction`, async ({ page }) => {
      await start(page);
      const inner = page.locator(shown);
      await expect(inner).toBeVisible();
      await page.keyboard.press("Escape");
      await expect(inner).toBeHidden();
      await expect(panel(page)).toBeVisible();
      await expect(log(page)).toHaveText("");
      await page.keyboard.press("Escape");
      await expect(panel(page)).toBeHidden();
      await expect(log(page)).toHaveText("esc");
      await expect(page.getByRole("button", { name: "Open", exact: true })).toBeFocused();
    });
  }
});

test("in a Dialog, Escape and a press in the Dialog close the popover only @interaction", async ({ page }) => {
  await open(page, "in-a-dialog");
  const dialog = page.getByRole("dialog", { name: "Export" });
  await expect(panel(page)).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(panel(page)).toBeHidden();
  await expect(dialog).toBeVisible();
  await expect(trigger(page)).toBeFocused();
  await trigger(page).click();
  await expect(panel(page)).toBeVisible();
  await page.getByRole("heading", { name: "Export" }).click();
  await expect(panel(page)).toBeHidden();
  await expect(dialog).toBeVisible();
});

test("in a Dialog, its trigger closes it and has focus after, also where a press does not focus a button (D218) @interaction", async ({ page }) => {
  await open(page, "in-a-dialog");
  await page.keyboard.press("Escape");
  await expect(panel(page)).toBeHidden();
  // Safari on a Mac: focus goes to what is around the button. Nothing here does
  // that by itself, Playwright's WebKit on Linux included.
  await page.evaluate(() =>
    document.addEventListener("mousedown", (event) => {
      if (!(event.target as Element).closest("button")) return;
      event.preventDefault();
      (event.target as Element).closest("button")!.parentElement!.closest<HTMLElement>("[tabindex], dialog")!.focus();
    }),
  );
  await trigger(page).click();
  await expect(panel(page)).toBeVisible();
  await trigger(page).click();
  await expect(panel(page)).toBeHidden();
  await expect(trigger(page)).toBeFocused();
});

test("left open in a Dialog that closes, it is out of the way, and on top again with the Dialog @interaction", async ({
  page,
}) => {
  await open(page, "in-a-dialog");
  await expect(panel(page).getByLabel("Payee")).toBeFocused();
  await page.getByRole("button", { name: "Apply" }).click();
  const dialog = page.getByRole("dialog", { name: "Export" });
  await expect(dialog).toBeHidden();
  await expect(panel(page)).toBeHidden();
  // An Escape now belongs to the page.
  await page.evaluate(() =>
    window.addEventListener(
      "keydown",
      (event) => setTimeout(() => (document.body.dataset.prevented = String(event.defaultPrevented))),
      { once: true, capture: true },
    ),
  );
  await page.keyboard.press("Escape");
  await expect(page.locator("body")).toHaveAttribute("data-prevented", "false");
  // By keyboard: a press would count as one outside, and close it.
  await page.getByRole("button", { name: "Export" }).focus();
  await page.keyboard.press("Enter");
  await expect(panel(page)).toBeVisible();
  expect(await painted(page)).toBe(true);
  await expect(panel(page).getByLabel("Payee")).toBeFocused();
  // From another control of the Dialog, Escape still goes to the popover first.
  await dialog.getByRole("button", { name: "Close" }).focus();
  await page.keyboard.press("Escape");
  await expect(panel(page)).toBeHidden();
  await expect(dialog).toBeVisible();
});

for (const name of ["Dialog first", "Dialog after"]) {
  for (const way of ["Close and ask", "Ask on top"]) {
    for (const end of ["Escape", "Remove"]) {
      test(`${way}, ${name}: after ${end} focus is where the reader was @interaction`, async ({ page }) => {
        await open(page, "to-a-dialog");
        await page.getByRole("button", { name }).click();
        await page.getByRole("button", { name: way }).click();
        await expect(page.getByRole("dialog", { name: "Remove the filter?" })).toBeVisible();
        if (end === "Escape") await page.keyboard.press("Escape");
        else await page.getByRole("button", { name: "Remove" }).click();
        await expect(page.getByRole("dialog", { name: "Remove the filter?" })).toBeHidden();
        const stays = way === "Ask on top" && end === "Escape";
        await expect(page.getByRole("dialog", { name })).toBeVisible({ visible: stays });
        await expect(page.getByRole("button", { name: stays ? way : name })).toBeFocused();
      });
    }
  }
}
