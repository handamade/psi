import { test, expect } from "@playwright/test";
import type { Page } from "@playwright/test";
import { engine } from "./engines";
import { settled } from "./settled";

/** D204: a link in a menu or a tab list keeps what a browser does with links. */

const go = (page: Page, id: string) =>
  page.goto(`/iframe.html?id=components-${id}&globals=theme:light`, { waitUntil: "networkidle" });
const hash = (page: Page) => page.evaluate(() => location.hash);
const mod = process.platform === "darwin" ? "Meta" : "Control";

test("a menu link is followed by a press, by Enter and by Space, and closes the menu @interaction", async ({ page }) => {
  for (const how of ["press", "Enter", "Space"]) {
    await go(page, "menu--links");
    const link = page.getByRole("menuitem", { name: "See the log" });
    if (how === "press") await link.click();
    else {
      await page.keyboard.press("ArrowDown");
      await expect(link).toBeFocused();
      await page.keyboard.press(how);
    }
    await expect(page.getByRole("menu")).toBeHidden();
    expect(await hash(page), how).toBe("#log");
  }
});

test("a menu link opens in a new tab, and the menu stays @interaction", async ({ page, context }) => {
  await go(page, "menu--links");
  for (const press of [{ modifiers: [mod] as ("Meta" | "Control")[] }, { button: "middle" as const }]) {
    const opened = context.waitForEvent("page");
    await page.getByRole("menuitem", { name: "Open the card" }).click(press);
    await (await opened).waitForURL(/#open$/);
    await expect(page.getByRole("menu")).toBeVisible();
    await settled(page);
    expect(await hash(page)).toBe("");
  }
});

test("a disabled menu link goes nowhere @interaction", async ({ page }) => {
  await go(page, "menu--links");
  await page.getByRole("menuitem", { name: "Change the limits" }).click({ force: true });
  await expect(page.getByRole("menu")).toBeVisible();
  await settled(page);
  expect(await hash(page)).toBe("");
});

test("menu links look like the other items @interaction", async ({ page }) => {
  await go(page, "menu--links");
  const look = (name: string) =>
    page.getByRole("menuitem", { name }).evaluate((el) => {
      const s = getComputedStyle(el);
      const b = el.getBoundingClientRect();
      return [b.x, b.width, b.height, s.color, s.textDecorationLine, s.font, s.cursor];
    });
  expect(await look("Open the card")).toEqual(await look("Rename"));
  expect(await look("See the log")).toEqual(await look("Rename"));
});

test("a plain press on a tab link selects it and does not go there @interaction", async ({ page }) => {
  await go(page, "tabs--links");
  for (const name of ["Billing", "Overview"]) {
    await page.getByRole("tab", { name }).click();
    await expect(page.getByRole("tab", { name })).toHaveAttribute("aria-selected", "true");
    expect(await hash(page)).toBe("");
  }
});

test("a tab link opens in a new tab and selects nothing @interaction", async ({ page, context }) => {
  await go(page, "tabs--links");
  const opened = context.waitForEvent("page");
  await page.getByRole("tab", { name: "Billing" }).click({ modifiers: [mod] });
  await (await opened).waitForURL(/#billing$/);
  await expect(page.getByRole("tab", { name: "Overview" })).toHaveAttribute("aria-selected", "true");
});

test("tab links are laid out as the button beside them, in both densities @interaction", async ({ page }) => {
  await go(page, "tabs--links");
  for (const density of ["", "compact"]) {
    await page.evaluate((d) => document.documentElement.setAttribute("data-psi-density", d), density);
    const line = (name: string) =>
      page.getByRole("tab", { name }).evaluate((el) => {
        const range = document.createRange();
        range.selectNodeContents(el);
        const [b, t] = [el.getBoundingClientRect(), range.getBoundingClientRect()];
        return { place: [b.y, b.height, t.y, t.left - b.left], line: getComputedStyle(el).textDecorationLine };
      });
    const button = await line("Log");
    for (const name of ["Billing", "Members"]) {
      const link = await line(name);
      expect(link.line).toBe(button.line);
      // WebKit has the text of a button and of a link on another half pixel.
      const most = engine() === "webkit" ? 0.5 : 0;
      link.place.forEach((v, i) => expect(Math.abs(v - button.place[i]!), `${name}, ${i}`).toBeLessThanOrEqual(most));
    }
  }
});

test("Tab goes from a tab to what its panel holds, or to the panel @interaction", async ({ page }) => {
  await go(page, "tabs--links");
  await page.getByRole("tab", { name: "Overview" }).focus();
  await page.keyboard.press("Tab");
  await expect(page.getByRole("tabpanel")).toBeFocused();
  await page.getByRole("tab", { name: "Billing" }).click();
  await page.keyboard.press("Tab");
  await expect(page.getByRole("link", { name: "The last invoice" })).toBeFocused();
});
