import { test, expect, type Page } from "@playwright/test";

/** D178 — typing, the caret, pasting, stepping and submitting, in a real browser.
 * jsdom has no caret placement, no undo and no layout. */

const story = (id: string) => `/iframe.html?id=components-numberinput--${id}&globals=theme:light`;
const open = (page: Page, id: string) => page.goto(story(id), { waitUntil: "networkidle" });
const caret = (page: Page, label: string) =>
  page.getByLabel(label, { exact: true }).evaluate((el: HTMLInputElement) => [el.selectionStart, el.selectionEnd]);

/** The page's x just before the character at `index` of the field's text. */
const xOf = (page: Page, label: string, index: number) =>
  page.getByLabel(label, { exact: true }).evaluate((el: HTMLInputElement, at) => {
    const probe = document.createElement("span");
    const { font, fontVariantNumeric } = getComputedStyle(el);
    Object.assign(probe.style, { font, fontVariantNumeric, position: "absolute", whiteSpace: "pre" });
    probe.textContent = el.value.slice(0, at);
    document.body.append(probe);
    const x = el.getBoundingClientRect().left + probe.getBoundingClientRect().width;
    probe.remove();
    return x;
  }, index);

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
});

for (const [locale, typed, shown, editing] of [
  ["en", "9876543.2", "9,876,543.20", "9876543.20"],
  ["de", "9876543,2", "9.876.543,20", "9876543,20"],
  ["fr", "9876543,2", "9\u202f876\u202f543,20", "9876543,20"],
  ["en-IN", "9876543.2", "98,76,543.20", "9876543.20"],
  ["ar-EG", "٩٨٧٦٥٤٣٫٢", "٩٬٨٧٦٬٥٤٣٫٢٠", "٩٨٧٦٥٤٣٫٢٠"],
] as const) {
  test(`${locale}: types, groups on leaving, ungroups on returning, and takes a paste @interaction`, async ({ page, context }) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await open(page, "locales");
    const input = page.getByLabel(locale, { exact: true });
    await input.press("ControlOrMeta+a");
    await page.keyboard.type(typed);
    await expect(input).toHaveValue(typed);
    await input.blur();
    await expect(input).toHaveValue(shown);
    await input.focus();
    await expect(input).toHaveValue(editing);
    await input.press("ControlOrMeta+a");
    // What the field itself shows, copied from elsewhere.
    await page.evaluate((text) => navigator.clipboard.writeText(text), shown);
    await input.press("ControlOrMeta+v");
    await input.blur();
    await expect(input).toHaveValue(shown);
    await expect(input).not.toHaveAttribute("aria-invalid");
  });
}

test("Tab selects the whole number, and typing replaces it @interaction", async ({ page }) => {
  await open(page, "in-form");
  await page.getByLabel("Completion threshold").focus();
  await page.keyboard.press("Tab");
  const budget = page.getByLabel("Budget");
  await expect(budget).toBeFocused();
  await expect(budget).toHaveValue("1234567.50");
  expect(await caret(page, "Budget")).toEqual([0, 10]);
  await page.keyboard.type("42");
  await expect(budget).toHaveValue("42");
});

for (const order of ["focus, then select", "select, which focuses"]) {
  test(`code that calls ${order}, gets the whole number @interaction`, async ({ page }) => {
    await open(page, "in-form");
    const budget = page.getByLabel("Budget");
    await budget.evaluate((el: HTMLInputElement, first) => {
      if (first) el.focus();
      el.select();
    }, order.startsWith("focus"));
    await expect(budget).toHaveValue("1234567.50");
    expect(await caret(page, "Budget")).toEqual([0, 10]);
  });
}

test("a click puts the caret on the digit under the pointer, though the grouping goes @interaction", async ({ page }) => {
  await open(page, "in-form");
  const budget = page.getByLabel("Budget");
  const box = (await budget.boundingBox())!;
  // "1,234,567.50": before the 5, which is index 6 grouped and 4 ungrouped.
  await page.mouse.click(await xOf(page, "Budget", 6), box.y + box.height / 2);
  await expect(budget).toHaveValue("1234567.50");
  expect(await caret(page, "Budget")).toEqual([4, 4]);
  await page.keyboard.type("9");
  await expect(budget).toHaveValue("12349567.50");
  expect(await caret(page, "Budget")).toEqual([5, 5]);
});

test("a drag from outside the field's focus selects the digits it crossed @interaction", async ({ page }) => {
  await open(page, "in-form");
  const budget = page.getByLabel("Budget");
  const box = (await budget.boundingBox())!;
  const y = box.y + box.height / 2;
  await page.mouse.move(await xOf(page, "Budget", 2), y);
  await page.mouse.down();
  await page.mouse.move(await xOf(page, "Budget", 9), y, { steps: 5 });
  await page.mouse.up();
  await expect(budget).toHaveValue("1234567.50");
  expect(await caret(page, "Budget")).toEqual([1, 7]);
});

test("typing in the middle keeps the caret, and undo works @interaction", async ({ page }) => {
  await open(page, "in-form");
  const budget = page.getByLabel("Budget");
  await budget.focus();
  await budget.evaluate((el: HTMLInputElement) => el.setSelectionRange(1, 1));
  await page.keyboard.type("00");
  await expect(budget).toHaveValue("100234567.50");
  expect(await caret(page, "Budget")).toEqual([3, 3]);
  await page.keyboard.press("ControlOrMeta+z");
  await expect(budget).toHaveValue("1234567.50");
});

test("clicking the unit focuses the field at its end @interaction", async ({ page }) => {
  await open(page, "percentage");
  await page.getByText("%", { exact: true }).click();
  await expect(page.getByLabel("Completion threshold")).toBeFocused();
  expect(await caret(page, "Completion threshold")).toEqual([5, 5]);
});

test("steps exactly, can be undone, stops at the limits, and Home moves the caret @interaction", async ({ page }) => {
  await open(page, "stepped");
  const rate = page.getByRole("spinbutton", { name: "Rate" });
  await rate.focus();
  await page.keyboard.press("ArrowUp");
  await expect(rate).toHaveValue("1.08510");
  await expect(rate).toHaveAttribute("aria-valuenow", "1.08510");
  expect(await caret(page, "Rate")).toEqual([7, 7]);
  await page.keyboard.press("PageDown");
  await expect(rate).toHaveValue("1.08410");
  await page.keyboard.press("ControlOrMeta+z");
  await expect(rate).toHaveValue("1.08510");
  await page.keyboard.press("Home");
  await expect(rate).toHaveValue("1.08510");
  await rate.fill("1.99995");
  await page.keyboard.press("ArrowUp");
  await expect(rate).toHaveValue("2.00000");
});

test("the mouse wheel changes nothing @interaction", async ({ page }) => {
  await open(page, "stepped");
  const rate = page.getByLabel("Rate");
  await rate.click();
  await page.mouse.wheel(0, 200);
  await page.mouse.wheel(0, -400);
  await expect(rate).toHaveValue("1.08500");
});

test("a keypad's decimal key types a comma in French, and undo still works @interaction", async ({ page }) => {
  await open(page, "locales");
  const input = page.getByLabel("fr", { exact: true });
  await input.fill("");
  await page.keyboard.type("12");
  // Playwright's own keypad has Num Lock off, where this key is Delete.
  const cdp = await page.context().newCDPSession(page);
  const key = { key: ".", code: "NumpadDecimal", windowsVirtualKeyCode: 110, isKeypad: true };
  await cdp.send("Input.dispatchKeyEvent", { type: "keyDown", text: ".", ...key });
  await cdp.send("Input.dispatchKeyEvent", { type: "keyUp", ...key });
  await page.keyboard.type("5");
  await expect(input).toHaveValue("12,5");
  await page.keyboard.press("ControlOrMeta+z");
  await expect(input).not.toHaveValue("12,5");
  await expect(input).toHaveValue(/^12/);
  await input.fill("12,5");
  await input.blur();
  await expect(input).toHaveValue("12,50");
});

test("submits plain decimals, refuses to submit a problem, and resets @interaction", async ({ page }) => {
  await open(page, "in-form");
  const threshold = page.getByLabel("Completion threshold");
  const budget = page.getByLabel("Budget");
  const sent = page.getByRole("status");
  await budget.fill("2,500");
  await page.keyboard.press("Enter");
  await expect(sent).toHaveText('Sent: [["threshold","80.00"],["budget","2500.00"]]');

  await threshold.fill("12,5");
  await expect(page.getByText("Enter a number, such as 12.5.")).toBeHidden();
  await page.keyboard.press("Enter");
  await expect(page.getByText("Enter a number, such as 12.5.")).toBeVisible();
  await expect(threshold).toHaveValue("12,5");
  await expect(threshold).toHaveAttribute("aria-invalid", "true");
  await expect(sent).toHaveText('Sent: [["threshold","80.00"],["budget","2500.00"]]');

  await threshold.fill("12.5");
  await expect(page.getByText("Enter a number, such as 12.5.")).toBeHidden();
  await page.getByRole("button", { name: "Save" }).click();
  await expect(sent).toHaveText('Sent: [["threshold","12.50"],["budget","2500.00"]]');

  await page.getByRole("button", { name: "Reset" }).click();
  await expect(budget).toHaveValue("1,234,567.50");
  await expect(threshold).toHaveValue("12.50");
});

test("the accessibility tree: role, value, limits, and the unit once @interaction", async ({ page }) => {
  const node = async (name: string) => {
    const cdp = await page.context().newCDPSession(page);
    const { nodes } = await cdp.send("Accessibility.getFullAXTree");
    const found = nodes.find((n) => n.name?.value === name && ["textbox", "spinbutton"].includes(String(n.role?.value)));
    const property = (key: string) => found?.properties?.find((p) => p.name === key)?.value.value;
    return { role: found?.role?.value, value: found?.value?.value, description: found?.description?.value, text: property("valuetext"), min: property("valuemin"), max: property("valuemax") };
  };
  await open(page, "percentage");
  expect(await node("Completion threshold")).toMatchObject({ role: "textbox", value: "80.00", description: "% From 0 to 100." });
  await open(page, "stepped");
  expect(await node("Rate")).toMatchObject({ role: "spinbutton", text: "1.08500", min: 0, max: 2 });
});

test("the size, width and looks of an Input, in a Toolbar and under compact @interaction", async ({ page }) => {
  await open(page, "beside-input");
  const look = async (el: Element) => {
    for (let i = 0; i < 2; i++) await new Promise(requestAnimationFrame);
    await Promise.all(el.getAnimations().map((a) => a.finished));
    const { borderTopColor, borderRadius, backgroundColor, color, fontSize, lineHeight, paddingLeft, outlineColor, outlineWidth, outlineOffset } = getComputedStyle(el);
    const { width, height } = el.getBoundingClientRect();
    return { width, height, borderTopColor, borderRadius, backgroundColor, color, fontSize, lineHeight, paddingLeft, outlineColor, outlineWidth, outlineOffset };
  };
  for (const [plain, number, height] of [["Name", "At least", 32], ["Compact name", "Compact at least", 24]] as const) {
    const input = page.getByLabel(plain, { exact: true });
    const native = page.getByLabel(number, { exact: true });
    const box = native.locator("..");
    const rest = await box.evaluate(look);
    expect(rest.height).toBe(height);
    expect(rest).toEqual(await input.evaluate(look));
    await box.hover();
    const hovered = await box.evaluate(look);
    expect(hovered.borderTopColor).not.toBe(rest.borderTopColor);
    await input.hover();
    expect(hovered).toEqual(await input.evaluate(look));
    await page.mouse.move(0, 0);
    await input.focus();
    const focused = await input.evaluate(look);
    await page.keyboard.press("Tab");
    await expect(native).toBeFocused();
    expect(await box.evaluate(look)).toEqual(focused);
  }
});

/** The first and last page rows with ink in a strip of the page. */
const ink = async (page: Page, x: number, width: number, box: { y: number; height: number }) => {
  const top = Math.round(box.y) + 3;
  const shot = await page.screenshot({ clip: { x: Math.round(x), y: top, width, height: Math.round(box.height) - 6 } });
  const rows = await page.evaluate(async (png) => {
    const image = new Image();
    image.src = `data:image/png;base64,${png}`;
    await image.decode();
    const canvas = Object.assign(document.createElement("canvas"), { width: image.width, height: image.height });
    const context = canvas.getContext("2d")!;
    context.drawImage(image, 0, 0);
    const { data } = context.getImageData(0, 0, image.width, image.height);
    return [...Array(image.height).keys()].filter((row) =>
      [...Array(image.width).keys()].some((column) => data[(row * image.width + column) * 4]! < 160));
  }, shot.toString("base64"));
  expect(rows.length).toBeGreaterThan(5);
  return [top + rows[0]!, top + rows.at(-1)!];
};
/** The last digits only: no comma and no border. */
const digits = async (page: Page, label: string) =>
  ink(page, (await xOf(page, label, 99)) - 12, 10, (await page.getByLabel(label, { exact: true }).boundingBox())!);

test("the digits stand on Input's line, to the pixel @interaction", async ({ page }) => {
  await open(page, "beside-input");
  for (const [plain, number] of [["Name", "At least"], ["Compact name", "Compact at least"]] as const) {
    expect(await digits(page, number)).toEqual(await digits(page, plain));
  }
});

test("the unit stands on the digits' line @interaction", async ({ page }) => {
  await open(page, "states");
  const unit = (await page.getByText("EUR", { exact: true }).boundingBox())!;
  const field = (await page.getByLabel("Amount", { exact: true }).boundingBox())!;
  const [, bottom] = await ink(page, unit.x, Math.floor(unit.width), field);
  expect(bottom).toBe((await digits(page, "Amount"))[1]);
});

test("two lines pasted are refused, not joined into one number @interaction", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await open(page, "locales");
  const input = page.getByLabel("en", { exact: true });
  for (const [pasted, shown, invalid] of [["100\n200\n", "100\t200", true], ["100\t200", "100\t200", true], ["2,500\n", "2,500.00", false]] as const) {
    await input.press("ControlOrMeta+a");
    await page.evaluate((text) => navigator.clipboard.writeText(text), pasted);
    await input.press("ControlOrMeta+v");
    await input.blur();
    await expect(input).toHaveValue(shown);
    await expect(input.and(page.locator("[aria-invalid=true]"))).toHaveCount(invalid ? 1 : 0);
  }
});

test("typing while the mouse button is still down goes into the plain number @interaction", async ({ page }) => {
  await open(page, "locales");
  const input = page.getByLabel("en", { exact: true });
  const { y, height } = (await input.boundingBox())!;
  await page.mouse.move(await xOf(page, "en", 5), y + height / 2);
  await page.mouse.down();
  await expect(input).toHaveValue("1,234,567.50");
  await page.keyboard.type("8");
  await expect(input).toHaveValue("12348567.50");
  await page.mouse.up();
  await expect(input).toHaveValue("12348567.50");
});

test("forced colours show one ring @interaction", async ({ page }) => {
  await page.emulateMedia({ forcedColors: "active", reducedMotion: "reduce" });
  await open(page, "percentage");
  await page.keyboard.press("Tab");
  const input = page.getByRole("textbox");
  await expect(input).toBeFocused();
  const ring = (el: Element) => getComputedStyle(el).outlineStyle;
  expect(await input.evaluate(ring)).toBe("none");
  expect(await input.locator("..").evaluate(ring)).toBe("solid");
});

/** D210: a prefix looks as Input's does, and a press on it is a press on the field. */
test("a prefix stands where Input's does, and a press on it focuses the field @interaction", async ({ page }) => {
  await open(page, "prefix");
  const at = (label: string) =>
    page.getByLabel(label, { exact: true }).evaluate((el) => {
      const box = el.parentElement!.getBoundingClientRect();
      const sign = el.previousElementSibling!;
      const { color, fontSize } = getComputedStyle(sign);
      // Where the text starts: Input keeps the space in a padding, this one in a gap.
      const from = (part: Element) => Math.round((part.getBoundingClientRect().left + parseFloat(getComputedStyle(part).paddingLeft) - box.left) * 10) / 10;
      return { sign: from(sign), text: from(el), top: sign.getBoundingClientRect().top - box.top, height: box.height, color, fontSize };
    });
  expect(await at("Price")).toEqual(await at("Reference"));
  await page.getByText("$", { exact: true }).first().click();
  await expect(page.getByLabel("Price", { exact: true })).toBeFocused();
});
