import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { test, expect, type Locator, type Page } from "@playwright/test";
import { engine } from "./engines";

/** D199 — forms: what a press reaches, how a field grows, and the buttons in
 * one, in a real browser. jsdom has no layout, no undo and no pseudo-elements. */

const axe = readFileSync(createRequire(import.meta.url).resolve("axe-core/axe.min.js"), "utf8");
const open = (page: Page, id: string, theme = "light") =>
  page.goto(`/iframe.html?id=${id.startsWith("data-") ? id : `components-${id}`}&globals=theme:${theme}`, { waitUntil: "networkidle" });
const height = (at: Locator) => at.evaluate((el) => el.getBoundingClientRect().height);

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
});

for (const id of [
  "input--prefix-and-suffix",
  "input--clear-and-show-password",
  "textarea--sizes",
  "textarea--growing",
  "checkbox--with-description",
  "checkboxgroup--in-a-field",
  "radiogroup--with-description",
  "numberinput--errors-on-submit",
]) {
  for (const theme of ["light", "ember"]) {
    test(`axe finds nothing in ${id} in ${theme} @interaction`, async ({ page }) => {
      await open(page, id, theme);
      await page.addScriptTag({ content: axe });
      const violations = await page.evaluate(async () => {
        const root = document.querySelector("#storybook-root")!;
        // @ts-expect-error axe is a global of the script above
        // A disabled field is exempt from the contrast rule, and so is the unit in it.
        const result = await axe.run({ include: root, exclude: "[data-psi-input-box]:has(:disabled)" }, { runOnly: ["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"] });
        return result.violations.map((v: { id: string; nodes: { html: string }[] }) => `${v.id}: ${v.nodes[0].html}`);
      });
      expect(violations).toEqual([]);
    });
  }
}

// ── A Field's label ────────────────────────────────────────────────

test("a press on a Field's label moves the focus into a RadioGroup, and picks nothing @interaction", async ({ page }) => {
  await open(page, "radiogroup--in-a-field");
  await page.getByText("Category", { exact: true }).click();
  const chosen = page.getByRole("radio", { checked: true });
  await expect(chosen).toBeFocused();
  await expect(chosen).toHaveAttribute("value", "idea");
});

test("a drag that selects a Field's label moves no focus, as beside an Input @interaction", async ({ page }) => {
  await open(page, "radiogroup--in-a-field");
  const label = (await page.getByText("Category", { exact: true }).boundingBox())!;
  await page.mouse.move(label.x + 1, label.y + label.height / 2);
  await page.mouse.down();
  await page.mouse.move(label.x + label.width - 4, label.y + label.height / 2, { steps: 4 });
  await page.mouse.up();
  expect(await page.evaluate(() => document.getSelection()!.toString())).not.toBe("");
  await expect(page.locator("[data-psi-field] :focus")).toHaveCount(0);
});

test("a press on a Field's label moves the focus into a SegmentedControl @interaction", async ({ page }) => {
  await open(page, "segmentedcontrol--in-a-field");
  await page.getByText("Range", { exact: true }).click();
  await expect(page.locator("[data-psi-field]").first().locator(":focus")).toHaveCount(1);
});

// ── Finding a field by its name ────────────────────────────────────

test("a form holds its errors until it is sent, then focuses the field it finds by name @interaction", async ({ page }) => {
  await open(page, "numberinput--errors-on-submit");
  const share = page.getByRole("textbox", { name: "Share" });
  await share.click();
  await page.keyboard.type("120");
  await page.keyboard.press("Tab");
  await expect(share).not.toHaveAttribute("aria-invalid");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(share).toBeFocused();
  await expect(share).toHaveAttribute("aria-invalid", "true");
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.type("12.5");
  await page.keyboard.press("Tab");
  await expect(share).toHaveValue("12.5");
  await expect(share).not.toHaveAttribute("aria-invalid");
});

// ── A Checkbox with no label ───────────────────────────────────────

for (const [size, row] of [[24, 24], [32, 32], [40, 40], [48, 48]] as const) {
  test(`a table's checkbox answers 24 by 24px in a ${size}px row, and the row and the box stay put @interaction`, async ({ page }) => {
    await open(page, `data-table--size-${size}`);
    const box = page.locator("#storybook-root tbody tr").first().getByRole("checkbox");
    const label = page.locator("#storybook-root tbody tr").first().locator("label");
    // Every whole pixel of the 24 by 24px. All 6px across are before the box, so that no container scrolls.
    const missed = await label.evaluate((el) => {
      const mark = el.querySelector("span")!.getBoundingClientRect();
      const out: string[] = [mark.width === 18 && mark.height === 18 ? "" : `box ${mark.width} by ${mark.height}`];
      for (let y = 0; y < 24; y++)
        for (let x = 0; x < 24; x++)
          if (document.elementFromPoint(mark.left - 6 + x + 0.5, mark.top - 3 + y + 0.5)?.closest("label") !== el) out.push(`${x},${y}`);
      return out.filter(Boolean);
    });
    // In a 24px row the area ends half a pixel into the next row, which has the rest.
    expect(missed.filter((at) => size !== 24 || !at.endsWith(",23"))).toEqual([]);
    const plain = await page.locator("#storybook-root tbody tr").first().evaluate((tr) => {
      const look = () => {
        const row = tr.getBoundingClientRect();
        const mark = tr.querySelector("label > span")!.getBoundingClientRect();
        return [row.height, mark.left, mark.top];
      };
      const before = look();
      const style = document.createElement("style");
      style.textContent = "label::after { content: none !important }";
      document.head.append(style);
      const after = look();
      style.remove();
      return [before, after];
    });
    expect(plain[0]).toEqual(plain[1]);
    expect(plain[0][0]).toBe(row);
    // The very corner of the area ticks it.
    const was = await box.isChecked();
    const mark = (await label.locator("span").first().boundingBox())!;
    await page.mouse.click(mark.x - 5, mark.y - 2);
    expect(await box.isChecked()).toBe(!was);
  });
}

// ── Options ────────────────────────────────────────────────────────

test("a press on a description ticks its box, which is named without it @interaction", async ({ page }) => {
  await open(page, "checkboxgroup--in-a-form");
  const email = page.getByRole("checkbox", { name: "Email", exact: true });
  await expect(email).toHaveAccessibleDescription("To the address on your account.");
  await page.getByText("To the address on your account.").click();
  await expect(email).toBeChecked();
});

test("a required CheckboxGroup stops the form until one box is ticked @interaction", async ({ page }) => {
  await open(page, "checkboxgroup--in-a-form");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("checkbox", { name: "Email", exact: true })).toBeFocused();
  await expect(page.locator("output")).toHaveText("");
  await page.keyboard.press("Tab");
  await page.keyboard.press("Space");
  await page.getByText("Push notification").click();
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.locator("output")).toHaveText("sms, push");
});

// ── Textarea ───────────────────────────────────────────────────────

test("a one-row Textarea has the text and the height of an Input of its size @interaction", async ({ page }) => {
  await open(page, "textarea--sizes");
  for (const size of [24, 32, 40, 48]) {
    const input = page.getByLabel(`Title, ${size}`);
    const area = page.getByLabel(`Notes, ${size}`);
    const font = (at: Locator) => at.evaluate((el) => [getComputedStyle(el).fontSize, getComputedStyle(el).paddingInlineStart]);
    expect(await font(area)).toEqual(await font(input));
    expect(Math.abs((await height(area)) - size)).toBeLessThanOrEqual(2);
  }
});

for (const native of [true, false]) {
  test.describe(native ? "with field-sizing" : "without field-sizing", () => {
    test.beforeEach(async ({ page }) => {
      if (native) return;
      await page.addInitScript(() => {
        const supports = CSS.supports.bind(CSS);
        CSS.supports = ((...args: [string, string?]) =>
          args[0].includes("field-sizing") ? false : supports(...(args as [string, string]))) as typeof CSS.supports;
        document.addEventListener("DOMContentLoaded", () => {
          const style = document.createElement("style");
          style.textContent = "textarea { field-sizing: fixed !important }";
          document.head.append(style);
        });
      });
    });

    test(`Textarea grows from rows to maxRows, and shrinks back (${native ? "browser" : "fallback"}) @interaction`, async ({ page }) => {
      await open(page, "textarea--growing");
      const edges = 14; // 6px and a border, above and below
      const at = (rows: number) => rows * 20 + edges;
      expect(await height(page.getByLabel("Empty"))).toBe(at(2));
      expect(await height(page.getByLabel("Four lines"))).toBe(at(4));
      expect(await height(page.getByLabel("Past the limit"))).toBe(at(5));
      expect(await height(page.getByLabel("No limit"))).toBe(at(7));

      const field = page.getByLabel("Empty");
      await field.click();
      await page.keyboard.type("1\n2\n3");
      await expect.poll(() => height(field)).toBe(at(3));
      await page.keyboard.type("\n4\n5\n6\n7");
      await expect.poll(() => height(field)).toBe(at(5));
      // The caret's line is in view: 7 lines in room for 5, less the padding and the line's own space.
      expect(await field.evaluate((el) => el.scrollTop)).toBeGreaterThanOrEqual(30);
      await page.keyboard.press("ControlOrMeta+a");
      await page.keyboard.press("Delete");
      await expect.poll(() => height(field)).toBe(at(2));
      expect(await page.locator("textarea").count()).toBe(4);
    });

    test(`typing at the end of a scrolled page does not move it (${native ? "browser" : "fallback"}) @interaction`, async ({ page }) => {
      await page.setViewportSize({ width: 600, height: 300 });
      await open(page, "textarea--growing");
      const field = page.getByLabel("No limit");
      await field.click();
      await page.keyboard.press("ControlOrMeta+End");
      await page.evaluate(() => {
        window.scrollTo(0, document.documentElement.scrollHeight);
      });
      // Its own scroll event comes with the next frame.
      await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
      await page.evaluate(() => {
        const seen: number[] = [];
        Object.assign(window, { seen });
        window.addEventListener("scroll", () => seen.push(window.scrollY));
      });
      const before = await page.evaluate(() => window.scrollY);
      expect(before).toBeGreaterThan(0);
      await page.keyboard.type("abc def");
      await page.waitForTimeout(100);
      expect(await page.evaluate(() => (window as unknown as { seen: number[] }).seen)).toEqual([]);
      expect(await page.evaluate(() => window.scrollY)).toBe(before);
    });

    test(`Textarea follows its width (${native ? "browser" : "fallback"}) @interaction`, async ({ page }) => {
      await open(page, "textarea--growing");
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));
      const field = page.getByLabel("No limit");
      await field.fill("word ".repeat(40));
      const wide = await height(field);
      await page.setViewportSize({ width: 260, height: 800 });
      await expect.poll(() => height(field)).toBeGreaterThan(wide);
      await expect.poll(() => field.evaluate((el) => el.scrollHeight - el.clientHeight)).toBe(0);
      expect(errors).toEqual([]);
    });

    test(`Textarea fills a taller row, as any field does (${native ? "browser" : "fallback"}) @interaction`, async ({ page }) => {
      test.skip(!native || engine() === "firefox", "without field-sizing a script gives the textarea the text's own height");
      await open(page, "textarea--growing");
      const field = page.getByLabel("No limit");
      const own = await height(field);
      await field.locator("..").evaluate((el) => { el.style.height = "400px"; });
      expect(await height(field)).toBeGreaterThan(own + 50);
      // Not where nothing stretches it.
      await field.locator("..").evaluate((el) => { el.style.alignItems = "start"; });
      if (engine() !== "webkit") expect(await height(field)).toBe(own);
    });

    test(`a height from the caller's class wins (${native ? "browser" : "fallback"}) @interaction`, async ({ page }) => {
      await open(page, "textarea--growing");
      await page.addStyleTag({ content: ".own { height: 100px }" });
      const field = page.getByLabel("Empty");
      await field.evaluate((el) => el.classList.add("own"));
      expect(await height(field)).toBe(100);
    });
  });
}

// ── Input ──────────────────────────────────────────────────────────

test("Input's box is its size, and a press on an affix focuses the text @interaction", async ({ page }) => {
  await open(page, "input--prefix-and-suffix");
  for (const size of [24, 32, 40, 48]) {
    const input = page.getByLabel(`Address, ${size}`);
    expect(await height(input.locator(".."))).toBe(size);
    await input.locator("..").getByText("https://").click();
    await expect(input).toBeFocused();
  }
});

test("an affix stands on the text's line @interaction", async ({ page }) => {
  await open(page, "input--prefix-and-suffix");
  for (const size of [24, 32, 40, 48]) {
    const input = page.getByLabel(`Address, ${size}`);
    const off = await input.evaluate((el) => {
      // Where the same font puts a line centred in the field, as a browser does with its text.
      const affix = el.previousElementSibling!.getBoundingClientRect();
      const box = el.getBoundingClientRect();
      return Math.abs((affix.top + affix.bottom) / 2 - (box.top + box.bottom) / 2);
    });
    expect(off).toBeLessThanOrEqual(0.5);
  }
});

test("the clear button shows while there is text, and the browser can undo it @interaction", async ({ page }) => {
  await open(page, "input--clear-and-show-password");
  const field = page.getByLabel("Search", { exact: true });
  const clear = field.locator("..").getByRole("button", { name: "Clear" });
  await clear.click();
  await expect(field).toHaveValue("");
  await expect(field).toBeFocused();
  await expect(clear).toBeHidden();
  await page.keyboard.press("ControlOrMeta+z");
  await expect(field).toHaveValue("Order 1042");
  await expect(clear).toBeVisible();

  await expect(page.locator("[data-psi-input-box]", { has: page.getByLabel("Empty search") }).getByRole("button")).toHaveCount(0);
  await expect(page.locator("[data-psi-input-box]", { has: page.getByLabel("Read only") }).getByRole("button")).toHaveCount(0);

  const from = page.getByLabel("From");
  const clearDate = from.locator("..").getByRole("button", { name: "Clear" });
  await clearDate.click();
  await expect(from).toHaveValue("");
  await expect(clearDate).toBeHidden();
});

test("the password shows and hides by keyboard, keeps the caret by mouse, and hides on submit @interaction", async ({ page }) => {
  await open(page, "input--clear-and-show-password");
  const field = page.getByLabel("Password", { exact: true });
  const box = field.locator("..");
  await field.focus();
  await field.evaluate((el: HTMLInputElement) => el.setSelectionRange(3, 5));
  await box.getByRole("button", { name: "Show password" }).click();
  await expect(field).toHaveAttribute("type", "text");
  await expect(field).toBeFocused();
  expect(await field.evaluate((el: HTMLInputElement) => [el.selectionStart, el.selectionEnd])).toEqual([3, 5]);
  await page.keyboard.press("Tab");
  const hide = box.getByRole("button", { name: "Hide password" });
  await expect(hide).toBeFocused();
  await page.keyboard.press("Space");
  await expect(field).toHaveAttribute("type", "password");
  await page.keyboard.press("Space");
  await expect(field).toHaveAttribute("type", "text");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(field).toHaveAttribute("type", "password");
});

for (const dir of ["ltr", "rtl"] as const) {
  test(`Input: clear and show password take 24 by 24 each, without overlap (${dir}) @interaction`, async ({ page }) => {
    await open(page, "input--clear-and-show-password");
    await page.evaluate((d) => (document.documentElement.dir = d), dir);
    for (const size of [24, 32, 40, 48]) {
      const areas = await page.getByLabel(`Name, ${size}`).evaluate((el) => {
        const box = el.parentElement!.getBoundingClientRect();
        const found: Record<string, { xs: Set<number>; ys: Set<number>; points: number }> = {};
        for (let y = Math.ceil(box.top); y < box.bottom; y++)
          for (let x = Math.ceil(box.left); x < box.right; x++) {
            const button = document.elementFromPoint(x, y)?.closest("button");
            if (!button) continue;
            const a = (found[button.getAttribute("aria-label")!] ??= { xs: new Set(), ys: new Set(), points: 0 });
            a.xs.add(x);
            a.ys.add(y);
            a.points++;
          }
        return Object.fromEntries(Object.entries(found).map(([name, a]) => [name, [a.xs.size, a.ys.size, a.points]]));
      });
      expect(areas).toEqual({ Clear: [24, 24, 576], "Show password": [24, 24, 576] });
    }
  });
}

test("one ring shows around Input's box, in forced colours too @interaction", async ({ page }) => {
  await page.emulateMedia({ forcedColors: "active", reducedMotion: "reduce" });
  await open(page, "input--clear-and-show-password");
  const field = page.getByLabel("Search", { exact: true });
  await field.focus();
  const style = (at: Locator) => at.evaluate((el) => getComputedStyle(el).outlineStyle);
  expect(await style(field)).toBe("none");
  expect(await style(field.locator(".."))).toBe("solid");
});
