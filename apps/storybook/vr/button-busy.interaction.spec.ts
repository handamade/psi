import { test, expect, type Locator, type Page } from "@playwright/test";
import { chromiumOnly, TOOL } from "./engines";

/** D184: `busy` on Button and IconButton. The width, the press and focus need a
 * browser: jsdom does no layout and applies no component CSS. No screenshots. */

const open = (page: Page, id: string, theme = "light") =>
  page.goto(`/iframe.html?id=${id}&globals=theme:${theme}`, { waitUntil: "networkidle" });

const box = (el: Locator) => el.evaluate((e) => e.getBoundingClientRect().toJSON() as DOMRect);

for (const theme of ["light", "ember"]) {
  test(`a busy button is as wide as it was, whatever it holds, in ${theme} @interaction`, async ({ page }) => {
    // A turning loader's rectangle is larger than its box.
    await page.emulateMedia({ reducedMotion: "reduce" });
    await open(page, "components-button--busy-shapes", theme);
    for (const size of ["24", "32", "40", "48", "compact"]) {
      for (const shape of ["text", "leading", "trailing", "both", "span", "middle"]) {
        const [rest, busy] = await page.getByTestId(`${shape}-${size}`).getByRole("button").all();
        const [a, b] = [await box(rest!), await box(busy!)];
        expect.soft(Math.abs(a.width - b.width), `${shape} ${size}`).toBeLessThan(0.05);
        expect.soft(b.height, `${shape} ${size}`).toBe(a.height);
        // One icon is drawn where one was, inside the button, clear of the label.
        const shown = await busy!.locator("> svg").evaluateAll((els) => els.filter((e) => getComputedStyle(e).opacity !== "0").map((e) => e.getBoundingClientRect()).map((r) => ({ left: r.left, right: r.right })));
        expect.soft(shown, `${shape} ${size}`).toHaveLength(shape === "both" ? 2 : 1);
        for (const r of shown) {
          expect.soft(r.left, `${shape} ${size}`).toBeGreaterThanOrEqual(b.left + 1);
          expect.soft(r.right, `${shape} ${size}`).toBeLessThanOrEqual(b.right - 1);
        }
      }
    }
  });
}

test("an action in a message does not move when it turns busy @interaction", async ({ page }) => {
  await open(page, "components-button--busy-in-messages");
  const boxes = await Promise.all((await page.getByRole("button", { name: "Retry" }).all()).map(box));
  expect(boxes).toHaveLength(4);
  for (const i of [0, 1]) {
    expect.soft(boxes[i + 2]!.x).toBeCloseTo(boxes[i]!.x, 1);
    expect.soft(boxes[i + 2]!.right).toBeCloseTo(boxes[i]!.right, 1);
  }
});

test("the loader stands where the icon stood @interaction", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await open(page, "components-button--busy-shapes");
  for (const shape of ["leading", "trailing", "both", "middle"]) {
    const [rest, busy] = await page.getByTestId(`${shape}-32`).getByRole("button").all();
    const icon = await box(rest!.locator("> svg").first());
    const loader = await box(busy!.locator("> svg").first());
    expect.soft(loader.x, shape).toBeCloseTo(icon.x, 1);
    expect.soft(loader.width, shape).toBeCloseTo(icon.width, 1);
  }
});

/** The pixels of a button that differ from its background, as the range of columns they take, in CSS px. */
const drawn = async (page: Page, el: Locator) => {
  const png = (await el.screenshot()).toString("base64");
  return page.evaluate(async (data) => {
    const img = new Image();
    img.src = `data:image/png;base64,${data}`;
    await img.decode();
    const ctx = Object.assign(document.createElement("canvas"), { width: img.width, height: img.height }).getContext("2d")!;
    ctx.drawImage(img, 0, 0);
    const { data: px } = ctx.getImageData(0, 0, img.width, img.height);
    const at = (x: number, y: number) => Array.from(px.slice((y * img.width + x) * 4, (y * img.width + x) * 4 + 3));
    // Left of the content, clear of the rounded corner.
    const ground = at(3, img.height / 2);
    const columns = Array.from({ length: img.width - 6 }, (_, i) => i + 3).filter((x) =>
      Array.from({ length: img.height - 8 }, (_, i) => i + 4).some((y) => at(x, y).some((c, i) => Math.abs(c - ground[i]!) > 24)));
    return { from: columns[0]!, to: columns.at(-1)! + 1, width: img.width };
  }, png);
};

for (const forcedColors of ["none", "active"] as const) {
  test(`with no icon only the loader is drawn, in the middle, with forced colours ${forcedColors} @interaction`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce", forcedColors });
    await open(page, "components-button--busy-shapes");
    for (const [size, loader] of [["24", 12], ["32", 16], ["40", 20], ["48", 24], ["compact", 12]] as const) {
      for (const shape of ["text", "span"]) {
        const [rest, busy] = await page.getByTestId(`${shape}-${size}`).getByRole("button").all();
        const label = await drawn(page, rest!);
        const mark = await drawn(page, busy!);
        expect.soft(label.to - label.from, `${shape} ${size}`).toBeGreaterThan(loader + 4);
        expect.soft(mark.to - mark.from, `${shape} ${size}`).toBeLessThanOrEqual(loader);
        expect.soft(Math.abs((mark.from + mark.to) / 2 - mark.width / 2), `${shape} ${size}`).toBeLessThanOrEqual(1.5);
        expect.soft((await box(busy!.locator("> svg"))).width, `${shape} ${size}`).toBe(loader);
      }
    }
  });
}

test("busy keeps the colours, at rest and under the pointer @interaction", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  for (const component of ["button", "iconbutton"]) {
    await open(page, `components-${component}--busy`);
    const look = (el: Locator) => el.evaluate((e) => { const s = getComputedStyle(e); return [s.opacity, s.color, s.backgroundColor, s.width]; });
    const rest = await page.getByTestId("rest").getByRole("button").all();
    const busy = await page.getByTestId("busy").getByRole("button").all();
    expect(busy.length).toBeGreaterThan(3);
    const before = await Promise.all(rest.map(look));
    for (const [i, el] of busy.entries()) {
      expect.soft(await look(el)).toEqual(before[i]);
      await el.hover();
      await page.mouse.down();
      expect.soft(await look(el)).toEqual(before[i]);
      await page.mouse.up();
      expect.soft(await el.evaluate((e) => getComputedStyle(e).cursor)).toBe("progress");
    }
  }
});

test("a double press submits once, and focus stays on the button @interaction", async ({ page }) => {
  await open(page, "components-button--busy-on-press");
  const send = page.getByRole("button", { name: "Send" });
  await send.dblclick();
  await expect(page.locator("output")).toHaveText("1");
  await expect(send).toHaveAttribute("aria-disabled", "true");
  await expect(send).toBeFocused();
  await page.keyboard.press("Enter");
  await page.keyboard.press("Space");
  await expect(send).not.toHaveAttribute("aria-disabled");
  await expect(page.locator("output")).toHaveText("1");
  await expect(send).toBeFocused();
  // And it works again.
  await page.keyboard.press("Enter");
  await expect(page.locator("output")).toHaveText("2");
});

test("Enter in a field submits once while the submit button is busy @interaction", async ({ page }) => {
  await open(page, "components-button--busy-on-press");
  const field = page.getByLabel("Amount");
  await field.press("Enter");
  await field.press("Enter");
  await field.press("Enter");
  await expect(page.locator("output")).toHaveText("1");
  await expect(field).toBeFocused();
});

test("an icon that names the button still does while the loader stands in for it @interaction", async ({ page }) => {
  chromiumOnly(TOOL.tree);
  await open(page, "components-button--busy-named-by-icon");
  const cdp = await page.context().newCDPSession(page);
  const { nodes } = await cdp.send("Accessibility.getFullAXTree");
  const names = nodes.filter((n) => n.role?.value === "button").map((n) => String(n.name?.value).replace(/\s+/g, " "));
  expect(names).toHaveLength(4);
  expect(names[0]).toContain("PDF");
  expect(names.slice(2)).toEqual(names.slice(0, 2));
});

for (const press of ["click", "Enter"]) {
  test(`the ${press} that turns a link busy still opens it @interaction`, async ({ page }) => {
    await open(page, "components-button--busy-on-press");
    const link = page.getByRole("link", { name: "Open report" });
    if (press === "click") await link.click();
    else await link.press("Enter");
    await expect(link).toHaveAttribute("aria-disabled", "true");
    await expect(page).toHaveURL(/#report$/);
    await expect(link).not.toHaveAttribute("href");
  });
}

test("a link that turns busy keeps focus and goes nowhere @interaction", async ({ page }) => {
  await open(page, "components-button--busy-on-press");
  const link = page.getByRole("link", { name: "Open report" });
  await link.focus();
  await page.keyboard.press("Enter");
  await expect(link).toHaveAttribute("aria-disabled", "true");
  await page.waitForTimeout(100); // a focus fix-up runs after the next frame
  await expect(link).toBeFocused();
  await page.evaluate(() => history.replaceState(null, "", location.href.replace("#report", "")));
  const url = page.url();
  await page.keyboard.press("Enter");
  await link.click({ force: true }); // Playwright waits for "enabled" otherwise
  expect(page.url()).toBe(url);
});

test("a screen reader finds the same name and why the button is off @interaction", async ({ page }) => {
  chromiumOnly(TOOL.tree);
  await open(page, "components-button--busy");
  const cdp = await page.context().newCDPSession(page);
  const { nodes } = await cdp.send("Accessibility.getFullAXTree");
  const buttons = nodes.filter((n) => n.role?.value === "button").map((n) => [n.name?.value, n.description?.value ?? ""]);
  const names = buttons.slice(0, 8).map(([name]) => name);
  expect(buttons.slice(0, 8)).toEqual(names.map((name) => [name, ""]));
  expect(buttons.slice(8)).toEqual(names.map((name) => [name, "In progress"]));
});

test("the loader turns, and stands still under reduced motion @interaction", async ({ page }) => {
  await open(page, "components-button--busy");
  const motion = () => page.getByTestId("busy").locator("svg").first().evaluate((e) => { const s = getComputedStyle(e); return [s.animationName, s.animationDuration, s.animationIterationCount]; });
  const [name, duration, count] = await motion();
  expect(name).toMatch(/loader-turn/);
  expect([duration, count]).toEqual(["0.9s", "infinite"]);
  await page.emulateMedia({ reducedMotion: "reduce" });
  expect((await motion())[0]).toBe("none");
});
