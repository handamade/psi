import { test, expect } from "@playwright/test";
import type { Locator, Page } from "@playwright/test";
import { belowAnchorFloor } from "./below-anchor-floor.js";
import { engine } from "./engines";
import { settled } from "./settled";

/** D204: what jsdom cannot see of a submenu: where it is, the way the pointer
 * takes to it, and the browser's own dismissal of nested popovers. */

const open = async (page: Page, id = "submenu") => {
  await page.goto(`/iframe.html?id=components-menu--${id}&globals=theme:light`, { waitUntil: "networkidle" });
  await expect(submenu(page)).toBeVisible();
};
const menu = (page: Page) => page.locator("[data-psi-menu]:not([data-psi-submenu])");
const submenu = (page: Page, name = "Move to") => page.getByRole("menu", { name, exact: true });
const item = (page: Page, name: string) => page.getByRole("menuitem", { name, exact: true });
const box = async (locator: Locator) => {
  await settled(locator.page());
  const b = (await locator.boundingBox())!;
  return { ...b, right: b.x + b.width, bottom: b.y + b.height };
};
const surround = async (page: Page, css: Partial<Record<string, string>>) => {
  await page.evaluate((css) => {
    Object.assign(document.querySelector<HTMLElement>("#storybook-root")!.style, css);
    window.dispatchEvent(new Event("resize"));
  }, css);
  await page.waitForTimeout(100);
};
const inWindow = async (page: Page, locator: Locator) => {
  const b = await box(locator);
  const { width, height } = page.viewportSize()!;
  expect(b.x).toBeGreaterThanOrEqual(0);
  expect(b.y).toBeGreaterThanOrEqual(0);
  expect(b.right).toBeLessThanOrEqual(width);
  expect(b.bottom).toBeLessThanOrEqual(height);
};

for (const floor of ["with CSS anchors", "without CSS anchors, stylesheet included"]) {
  test.describe(floor, () => {
    let switchedOff = () => 1;
    test.beforeEach(async ({ page }) => {
      if (floor.startsWith("without")) switchedOff = await belowAnchorFloor(page);
    });
    test.afterEach(() => expect(switchedOff()).toBeGreaterThan(0));

    for (const [id, side] of [["submenu", "right"], ["submenu-right-to-left", "left"]] as const) {
      test(`${id}: beside the menu, its first item level with its own @interaction`, async ({ page }) => {
        await open(page, id);
        const parent = await box(item(page, "Move to"));
        const first = await box(item(page, "Inbox"));
        const panel = await box(submenu(page));
        const around = await box(menu(page));
        expect(Math.abs(first.y - parent.y)).toBeLessThanOrEqual(1);
        // It meets the menu's edge and does not cover it.
        const gap = side === "right" ? panel.x - around.right : around.x - panel.right;
        expect(Math.abs(gap)).toBeLessThanOrEqual(2);
      });
    }

    test("no room at the end: at the other side @interaction", async ({ page }) => {
      await page.setViewportSize({ width: 700, height: 500 });
      await open(page);
      await surround(page, { paddingInlineStart: "440px" });
      const panel = await box(submenu(page));
      expect(panel.right).toBeLessThanOrEqual((await box(item(page, "Move to"))).x);
      await inWindow(page, submenu(page));
    });

    test("no room below: up, still beside it @interaction", async ({ page }) => {
      await page.setViewportSize({ width: 700, height: engine() === "webkit" ? 440 : 420 });
      await open(page);
      await surround(page, { paddingBlockStart: "160px" });
      // In steps, as a window is dragged: WebKit chooses the side again one change
      // of size late, and not when the page moves under an open menu.
      for (const height of engine() === "webkit" ? [430, 422, 420] : []) {
        await page.setViewportSize({ width: 700, height });
        await page.waitForTimeout(100);
      }
      const panel = await box(submenu(page));
      const parent = await box(item(page, "Move to"));
      expect(panel.x).toBeGreaterThanOrEqual(parent.right);
      await inWindow(page, submenu(page));
    });

    test("on a phone: under or over its item, which stays in view @interaction", async ({ page }) => {
      await page.setViewportSize({ width: 320, height: 640 });
      await open(page);
      await inWindow(page, submenu(page));
      const panel = await box(submenu(page));
      const parent = await box(item(page, "Move to"));
      expect(panel.y >= parent.bottom || panel.bottom <= parent.y).toBe(true);
      await item(page, "Archive").click();
      await expect(menu(page)).toBeHidden();
    });
  });
}

test("the pointer goes to a lower entry straight over the other items @interaction", async ({ page }) => {
  await open(page);
  const from = await box(item(page, "Move to"));
  const to = await box(page.getByRole("menuitemcheckbox", { name: "Tell the team" }));
  await page.mouse.move(from.x + from.width - 30, from.y + from.height / 2);
  const passed = new Set<string>();
  const [x0, y0, x1, y1] = [from.x + from.width - 30, from.y + from.height / 2, to.x + 20, to.y + to.height / 2];
  for (let i = 1; i <= 12; i++) {
    const [x, y] = [x0 + ((x1 - x0) * i) / 12, y0 + ((y1 - y0) * i) / 12];
    await page.mouse.move(x, y);
    passed.add(await page.evaluate(([x, y]) => document.elementFromPoint(x, y)?.closest("[role^=menuitem]")?.textContent ?? "", [x, y]));
  }
  expect([...passed]).toContain("Share"); // or the path proves nothing
  await page.waitForTimeout(500);
  await expect(submenu(page)).toBeVisible();
  await expect(submenu(page, "Share")).toBeHidden();
});

test("resting on another item changes the submenu, and leaves focus alone @interaction", async ({ page }) => {
  await open(page);
  // The press that opened the first one left it there.
  const focused = page.locator(":focus");
  await expect(focused).toHaveText("Move to");
  await item(page, "Share").hover();
  await expect(submenu(page, "Share")).toBeVisible();
  await expect(submenu(page)).toBeHidden();
  await expect(focused).toHaveText("Move to");
  await item(page, "Rename").hover();
  await expect(submenu(page, "Share")).toBeHidden();
});

test("the keyboard goes in and out, one level at a time @interaction", async ({ page }) => {
  await open(page);
  await page.keyboard.press("Home");
  await expect(submenu(page)).toBeHidden();
  await page.keyboard.press("ArrowDown");
  await expect(item(page, "Move to")).toBeFocused();
  await page.keyboard.press("ArrowRight");
  await expect(item(page, "Inbox")).toBeFocused();
  await page.keyboard.press("ArrowLeft");
  await expect(submenu(page)).toBeHidden();
  await expect(item(page, "Move to")).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(item(page, "Inbox")).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(submenu(page)).toBeHidden();
  await expect(item(page, "Move to")).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(menu(page)).toBeHidden();
  await expect(page.getByRole("button", { name: "Actions" })).toBeFocused();
});

test("choosing in it closes everything; so does a press outside @interaction", async ({ page }) => {
  await open(page);
  await item(page, "Archive").click();
  await expect(submenu(page)).toBeHidden();
  await expect(menu(page)).toBeHidden();
  const trigger = page.getByRole("button", { name: "Actions" });
  await expect(trigger).toBeFocused();
  await trigger.click();
  await item(page, "Move to").click();
  await expect(submenu(page)).toBeVisible();
  await page.mouse.click(600, 500);
  await expect(submenu(page)).toBeHidden();
  await expect(menu(page)).toBeHidden();
  // It does not come back with the menu.
  await trigger.click();
  await expect(menu(page)).toBeVisible();
  await expect(submenu(page)).toBeHidden();
});

test("the arrow is as far from the item's end in both directions @interaction", async ({ page }) => {
  const ends: number[] = [];
  for (const id of ["submenu", "submenu-right-to-left"]) {
    await open(page, id);
    ends.push(
      await item(page, "Move to").evaluate((el) => {
        const [i, a] = [el.getBoundingClientRect(), el.querySelector("svg polyline")!.getBoundingClientRect()];
        return getComputedStyle(el).direction === "rtl" ? a.left - i.left : i.right - a.right;
      }),
    );
  }
  expect(ends[1]).toBeCloseTo(ends[0], 0);
});

test("a setting with closeOnSelect={false} changes and leaves both menus open @interaction", async ({ page }) => {
  await open(page);
  const setting = page.getByRole("menuitemcheckbox", { name: "Tell the team" });
  await expect(setting).toBeChecked();
  await setting.click();
  await expect(setting).not.toBeChecked();
  await expect(setting).toBeFocused();
  await page.keyboard.press("Space");
  await expect(setting).toBeChecked();
  await expect(submenu(page)).toBeVisible();
  await expect(menu(page)).toBeVisible();
});

test("Tab in a submenu leaves the menu @interaction", async ({ page }) => {
  await open(page);
  await page.keyboard.press("ArrowRight");
  await expect(item(page, "Inbox")).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(menu(page)).toBeHidden();
  await expect(submenu(page)).toBeHidden();
});

test("ticks in a submenu do not indent the menu around it @interaction", async ({ page }) => {
  await open(page);
  const start = (name: string) =>
    item(page, name).evaluate((el) => {
      const range = document.createRange();
      range.selectNodeContents(el);
      return range.getBoundingClientRect().left - el.getBoundingClientRect().left;
    });
  expect(await start("Rename")).toBeCloseTo(await start("Delete"), 0);
  expect((await start("Inbox")) - (await start("Rename"))).toBeCloseTo(24, 0);
});

test.describe("on a touch screen", () => {
  test.use({ hasTouch: true });
  test("a press opens it, and the next one closes it @interaction", async ({ page }) => {
    await open(page);
    await item(page, "Share").tap();
    await expect(submenu(page, "Share")).toBeVisible();
    await expect(submenu(page)).toBeHidden();
    await item(page, "Share").tap();
    await expect(submenu(page, "Share")).toBeHidden();
    await expect(menu(page)).toBeVisible();
  });
});
