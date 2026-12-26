import { test, expect, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";

/** D226 — drawn options, a press that opens, a reset, a bare Switch's target, times that are off, the choice in force. */

const axe = readFileSync(createRequire(import.meta.url).resolve("axe-core/axe.min.js"), "utf8");

const open = async (page: Page, id: string, theme = "light") => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(`/iframe.html?id=components-${id}&globals=theme:${theme}`, { waitUntil: "networkidle" });
};
const listOpen = (page: Page) => page.locator("[data-psi-combobox-popup]").evaluate((el) => el.matches(":popover-open"));

for (const theme of ["light", "dark", "ember", "acme"]) {
  for (const id of ["combobox--open-drawn-options", "switch--without-label", "datepicker--open-time-off", "daterangepicker--preset-in-force"]) {
    test(`axe finds nothing in ${id} in ${theme} @interaction`, async ({ page }) => {
      await open(page, id, theme);
      if (id.startsWith("combobox")) {
        await page.getByRole("combobox").focus();
        await page.keyboard.press("ArrowDown");
        await expect.poll(() => listOpen(page)).toBe(true);
      }
      if (id.startsWith("datepicker")) {
        await page.locator("[data-psi-date-open]").click();
        await expect(page.locator("[data-psi-date-time-reason]")).toBeVisible();
      }
      await page.addScriptTag({ content: axe });
      const violations = await page.evaluate(async () => {
        // @ts-expect-error axe is a global of the script above
        const result = await axe.run("#storybook-root", { runOnly: ["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"] });
        return result.violations.map((v: { id: string; nodes: { html: string }[] }) => [v.id, v.nodes.map((n) => n.html)]);
      });
      expect(violations).toEqual([]);
    });
  }
}

test("a Switch without a label answers to a press in 36 by 24px, and takes the room of its track @interaction", async ({ page }) => {
  await open(page, "switch--without-label");
  const reach = await page.getByRole("switch").first().evaluate((el) => {
    const label = el.closest("label")!;
    const box = label.getBoundingClientRect();
    const [left, top] = [Math.round(box.left), Math.round(box.top)];
    const hits = { left: Infinity, right: -Infinity, top: Infinity, bottom: -Infinity };
    let n = 0;
    for (let x = -10; x < 50; x++) {
      for (let y = -10; y < 40; y++) {
        if (document.elementFromPoint(left + x, top + y)?.closest("label") !== label) continue;
        n += 1;
        hits.left = Math.min(hits.left, x);
        hits.right = Math.max(hits.right, x + 1);
        hits.top = Math.min(hits.top, y);
        hits.bottom = Math.max(hits.bottom, y + 1);
      }
    }
    return { ...hits, n, width: box.width, height: box.height };
  });
  expect(reach).toEqual({ left: 0, right: 36, top: -2, bottom: 22, n: 36 * 24, width: 36, height: 20 });
});

test("a reset leaves what the app holds, and the next press is reported @interaction", async ({ page }) => {
  await open(page, "switch--in-form-reset");
  const [held, box, select, own] = [
    page.getByRole("switch", { name: "Held switch" }), page.getByRole("checkbox"), page.getByRole("combobox"), page.getByRole("switch", { name: "Own switch" }),
  ];
  await held.press("Space");
  await box.press("Space");
  await select.selectOption("b");
  await own.press("Space");
  await page.getByRole("button", { name: "Reset" }).click();
  await expect(own).not.toBeChecked();
  await expect(held).toBeChecked();
  await expect(box).toBeChecked();
  await expect(select).toHaveValue("b");
  await held.press("Space");
  await expect(held).not.toBeChecked();
  // The app heard "on" before the reset, so it turns it on and off again.
  await own.press("Space");
  await own.press("Space");
  await expect(page.locator("output")).toHaveText("off");
  await page.getByRole("button", { name: "Reset" }).click();
  await own.press("Space");
  await expect(page.locator("output")).toHaveText("on");
});

test("a press on the text opens the list, and one on the label does not; the first edit drops the value @interaction", async ({ page }) => {
  await open(page, "combobox--press-to-open");
  const input = page.getByRole("combobox");
  await page.getByText("City", { exact: true }).click();
  await expect(input).toBeFocused();
  expect(await listOpen(page)).toBe(false);
  await input.click();
  await expect.poll(() => listOpen(page)).toBe(true);
  await input.click();
  expect(await listOpen(page)).toBe(true);
  const sent = page.locator('input[name="city"]');
  await page.keyboard.press("End");
  await page.keyboard.type("x");
  await expect(sent).toHaveValue("");
  await page.keyboard.press("Escape");
  await page.keyboard.press("Escape");
  await expect(input).toHaveValue("Berlin");
  await expect(sent).toHaveValue("ber");
});

test("an option that is drawn is named by its words, and keeps its row and mark @interaction", async ({ page }) => {
  await open(page, "combobox--open-drawn-options");
  await page.getByRole("combobox").focus();
  await page.keyboard.press("ArrowDown");
  const option = page.getByRole("option", { name: "Hungarian forint HUF" });
  await expect(option).toHaveAttribute("aria-selected", "true");
  await page.getByRole("option", { name: "Euro EUR" }).getByText("EUR", { exact: true }).click();
  await expect(page.getByRole("combobox")).toHaveValue("Euro");
});

test("arrows step the part of the time the caret is in, which stays selected @interaction", async ({ page }) => {
  await open(page, "datepicker--open-time-off");
  await page.locator("[data-psi-date-open]").click();
  const time = page.locator("[data-psi-date-time]");
  await time.focus();
  await time.evaluate((el: HTMLInputElement) => el.setSelectionRange(4, 4));
  await page.keyboard.press("ArrowDown");
  // 18:30 is off, and so is every minute down to 16:59.
  await expect(time).toHaveValue("16:59");
  expect(await time.evaluate((el: HTMLInputElement) => [el.selectionStart, el.selectionEnd])).toEqual([3, 5]);
  await expect(page.locator("[data-psi-date-time-reason]")).toHaveCount(0);
  await time.evaluate((el: HTMLInputElement) => el.setSelectionRange(0, 0));
  await page.keyboard.press("ArrowUp");
  await expect(time).toHaveValue("16:59");
  await expect(page.locator("[data-psi-date-open]")).toHaveAttribute("aria-expanded", "true");
});

test("the choice in force keeps its size, and shows in forced colours @interaction", async ({ page, browserName }) => {
  await open(page, "daterangepicker--preset-in-force");
  const choices = page.getByRole("group", { name: "Period" }).first().locator("xpath=ancestor-or-self::*[.//button[text()='Yesterday' or .='Yesterday']][1]");
  const [week, yesterday] = [choices.getByRole("button", { name: "Last 7 days" }), choices.getByRole("button", { name: "Yesterday" })];
  await expect(week).toHaveAttribute("aria-current", "true");
  const before = [await week.boundingBox(), await yesterday.boundingBox()];
  await yesterday.click();
  await expect(yesterday).toHaveAttribute("aria-current", "true");
  await expect(week).not.toHaveAttribute("aria-current");
  expect([await week.boundingBox(), await yesterday.boundingBox()]).toEqual(before);
  if (browserName !== "chromium") return;
  await page.emulateMedia({ forcedColors: "active", reducedMotion: "reduce" });
  const background = (el: Element) => getComputedStyle(el).backgroundColor;
  expect(await yesterday.evaluate(background)).not.toBe(await week.evaluate(background));
});
