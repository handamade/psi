import { test, expect, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { settled } from "./settled";

/** D211 — groups in a Combobox, a form's reset, and what a bare Radio answers to. */

const axe = readFileSync(createRequire(import.meta.url).resolve("axe-core/axe.min.js"), "utf8");

const open = async (page: Page, id: string, theme = "light") => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(`/iframe.html?id=components-${id}&globals=theme:${theme}`, { waitUntil: "networkidle" });
};

async function openList(page: Page) {
  await page.getByRole("combobox").focus();
  await page.keyboard.press("ArrowDown");
  const popup = page.locator("[data-psi-combobox-popup]");
  await expect.poll(() => popup.evaluate((el) => el.matches(":popover-open"))).toBe(true);
  await settled(page);
  return popup;
}

for (const theme of ["light", "dark", "ember", "acme"]) {
  for (const id of ["combobox--open-groups", "switch--with-description", "radiogroup--without-label"]) {
    test(`axe finds nothing in ${id} in ${theme} @interaction`, async ({ page }) => {
      await open(page, id, theme);
      if (id.startsWith("combobox")) await openList(page);
      await page.addScriptTag({ content: axe });
      const violations = await page.evaluate(async () => {
        // @ts-expect-error axe is a global of the script above
        const result = await axe.run(
          // Off, a control is exempt from the contrast rule.
          { include: "#storybook-root", exclude: ["label:has(:disabled)", "[aria-disabled=true]"] },
          { runOnly: ["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"] },
        );
        return result.violations.map((v: { id: string; nodes: { html: string }[] }) => `${v.id}: ${v.nodes[0]!.html}`);
      });
      expect(violations).toEqual([]);
    });
  }
}

test("moving up to a group's first option brings its heading into view @interaction", async ({ page }) => {
  await open(page, "combobox--open-groups");
  const popup = await openList(page);
  await popup.evaluate((el) => (el.style.maxBlockSize = "80px"));
  await page.keyboard.press("ArrowUp"); // Berlin to Amsterdam, or on from there
  for (let i = 0; i < 9; i++) {
    const name = await page.locator("[data-highlighted] [data-psi-combobox-option-label]").textContent();
    const seen = await popup.evaluate((el) => {
      const box = el.getBoundingClientRect();
      const inside = (e: Element) => {
        const r = e.getBoundingClientRect();
        return r.top >= box.top - 0.5 && r.bottom <= box.bottom + 0.5;
      };
      const option = el.querySelector("[data-highlighted]")!;
      const heading = option.previousElementSibling?.matches("[data-psi-combobox-group]") ? option.previousElementSibling : null;
      return { option: inside(option), heading: heading === null || inside(heading) };
    });
    expect(seen, `at ${name}`).toEqual({ option: true, heading: true });
    await page.keyboard.press("ArrowUp");
  }
});

test("a pointer on a group's first option does not move the list under itself @interaction", async ({ page }) => {
  await open(page, "combobox--open-groups");
  const popup = await openList(page);
  await popup.evaluate((el) => (el.style.maxBlockSize = "120px"));
  const option = page.getByRole("option", { name: "Bengaluru" });
  // Its heading is just out of view, above it.
  const top = await option.evaluate((el) => {
    const list = el.closest("[data-psi-combobox-popup]")!;
    list.scrollTop += el.getBoundingClientRect().top - list.getBoundingClientRect().top - 1;
    return list.scrollTop;
  });
  const box = (await option.boundingBox())!;
  await page.mouse.move(box.x + 40, box.y + 10);
  await page.mouse.move(box.x + 42, box.y + 10);
  await expect(option).toHaveAttribute("data-highlighted", "true");
  expect(await popup.evaluate((el) => el.scrollTop)).toBeCloseTo(top, 0);
  await page.mouse.down();
  await page.mouse.up();
  await expect(page.getByRole("combobox")).toHaveValue("Bengaluru");
});

test("a group's heading takes no highlight and no press @interaction", async ({ page }) => {
  await open(page, "combobox--open-groups");
  const popup = await openList(page);
  await page.locator("[data-psi-combobox-group]").last().click();
  await expect(page.getByRole("combobox")).toHaveValue("Berlin");
  await expect(page.getByRole("combobox")).toBeFocused();
  expect(await popup.evaluate((el) => el.matches(":popover-open"))).toBe(true);
  await expect(page.locator("[data-highlighted] [data-psi-combobox-option-label]")).toHaveText("Berlin");
});

test("a form's reset empties a Combobox that started empty @interaction", async ({ page }) => {
  await open(page, "combobox--in-form");
  const input = page.getByRole("combobox");
  await input.fill("ber");
  await page.keyboard.press("Enter");
  const submitted = () => page.locator("form").evaluate((form: HTMLFormElement) => new FormData(form).get("city"));
  expect(await submitted()).toBe("ber");
  await page.locator("form").evaluate((form: HTMLFormElement) => form.reset());
  await expect(input).toHaveValue("");
  expect(await submitted()).toBe("");
});

test("a Radio without a label answers to a press in 24 by 24px, and takes the room of its circle @interaction", async ({ page }) => {
  await open(page, "radiogroup--without-label");
  const reach = await page.getByRole("radio").first().evaluate((el) => {
    const label = el.closest("label")!;
    const circle = el.nextElementSibling!.getBoundingClientRect();
    const hits = { left: Infinity, right: -Infinity, top: Infinity, bottom: -Infinity };
    let n = 0;
    // Whole pixels: elementFromPoint rounds a half to the next one.
    for (let x = -14; x < 30; x++) {
      for (let y = -14; y < 30; y++) {
        if (document.elementFromPoint(Math.round(circle.left) + x, Math.round(circle.top) + y)?.closest("label") !== label) continue;
        n += 1;
        hits.left = Math.min(hits.left, x);
        hits.right = Math.max(hits.right, x + 1);
        hits.top = Math.min(hits.top, y);
        hits.bottom = Math.max(hits.bottom, y + 1);
      }
    }
    return { ...hits, n, width: label.getBoundingClientRect().width, height: label.getBoundingClientRect().height };
  });
  expect(reach).toMatchObject({ left: -8, right: 16, top: -4, bottom: 20, n: 24 * 24 });
  expect(reach.width).toBe(16);
});

test("a press on a Switch's description turns it @interaction", async ({ page }) => {
  await open(page, "switch--with-description");
  const toggle = page.getByRole("switch", { name: "Failed payments", exact: true });
  await expect(toggle).toHaveAccessibleDescription(/^Sent at once/);
  await page.getByText(/^Sent at once/).click();
  await expect(toggle).toBeChecked();
});
