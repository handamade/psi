import { test, expect } from "@playwright/test";
import type { Locator, Page } from "@playwright/test";
import { notIn } from "./engines";

/** D229: a button, a chip and a pressable card come in by 2px a side while they
 * are held, and come back on the spring. Only a browser scales anything, and only
 * a real press shows a click that is lost. */

test.describe.configure({ mode: "parallel" });

const open = (page: Page, story: string) =>
  page.goto(`/iframe.html?id=components-${story}&globals=theme:light`, { waitUntil: "networkidle" });

const width = (target: Locator) => target.evaluate((el) => el.getBoundingClientRect().width);
const scaleOf = (target: Locator) => target.evaluate((el) => getComputedStyle(el).scale);
/** Every movement in the page has ended, but for a loader's, which has no end. */
const still = (page: Page) =>
  page.evaluate(() =>
    Promise.allSettled(
      document.getAnimations().filter((a) => a.effect!.getComputedTiming().endTime !== Infinity).map((a) => a.finished),
    ),
  );

async function hold(page: Page, target: Locator) {
  const box = (await target.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  // A card that lifts under the pointer goes on while it is pressed.
  await still(page);
  await page.mouse.down();
}

const first = (page: Page, name: string) => page.getByRole("button", { name }).first();

const gives: [name: string, story: string, target: (page: Page) => Locator][] = [
  ["a Button", "button--accent", (page) => page.locator("#storybook-root button")],
  ["a Button that is a link", "button--as-link", (page) => page.locator("#storybook-root a")],
  ["an IconButton", "iconbutton--accent", (page) => page.locator("#storybook-root button")],
  ["a Chip", "chip--groups", (page) => first(page, "Paid")],
];

for (const [name, story, target] of gives) {
  test(`${name} gives 2px a side while held, and comes back @interaction`, async ({ page }) => {
    await open(page, story);
    const el = target(page);
    const rest = await width(el);
    await hold(page, el);
    const held = Math.max(rest * 0.9, rest - 4);
    await expect.poll(() => width(el)).toBeCloseTo(held, 1);
    await page.mouse.up();
    await still(page);
    expect(await width(el)).toBe(rest);
    expect(await scaleOf(el)).toBe("none");
  });
}

const cardOf = (page: Page, action: string) =>
  page.locator("[class*=_card_]").filter({ has: page.getByText(action, { exact: true }) }).last();

test("a card gives as a whole when its action is pressed, and not for a button in it @interaction", async ({ page }) => {
  await open(page, "card--pressable");
  const sales = cardOf(page, "Sales");
  const rest = await width(sales);
  const link = page.getByRole("link", { name: "Sales" });

  // The action covers the card: this is on the card's text, not on its title.
  const text = page.getByText("Orders and refunds");
  await hold(page, text);
  await expect.poll(() => width(sales)).toBeCloseTo(rest - 4, 1);
  await page.mouse.up();
  await expect(page).toHaveURL(/#sales$/);
  await still(page);
  expect(await width(sales)).toBe(rest);

  const download = page.getByRole("button", { name: "Download" });
  await hold(page, download);
  await expect.poll(() => scaleOf(download)).not.toBe("none");
  expect(await scaleOf(sales)).toBe("none");
  await page.mouse.up();
  await expect(link).toBeVisible();

  const stock = cardOf(page, "Stock");
  await hold(page, page.getByText("What is running low."));
  await expect.poll(() => width(stock)).toBeCloseTo((await stock.evaluate((el) => (el as HTMLElement).offsetWidth)) - 4, 0);
  await page.mouse.up();

  await hold(page, page.getByText("You have no access."));
  await page.waitForTimeout(200);
  expect(await scaleOf(cardOf(page, "Staff"))).toBe("none");
  await page.mouse.up();
});

test("nothing around a held button moves @interaction", async ({ page }) => {
  await open(page, "button--all-variants");
  const layout = () =>
    page.evaluate(() => ({
      page: [document.documentElement.scrollWidth, document.documentElement.scrollHeight],
      boxes: [...document.querySelectorAll<HTMLElement>("#storybook-root *")]
        .filter((el) => el instanceof HTMLElement)
        .map((el) => [el.offsetLeft, el.offsetTop, el.offsetWidth, el.offsetHeight]),
    }));
  const before = await layout();
  const button = page.locator("#storybook-root button").first();
  await hold(page, button);
  await expect.poll(() => scaleOf(button)).not.toBe("none");
  await page.waitForTimeout(200);
  expect(await layout()).toEqual(before);
  await page.mouse.up();
  await page.waitForTimeout(80);
  expect(await layout()).toEqual(before);
});

const near = 0.4;
const edges: [name: string, at: (w: number, h: number) => [number, number]][] = [
  ["left", (_w, h) => [near, h / 2]],
  ["right", (w, h) => [w - near, h / 2]],
  ["top", (w) => [w / 2, near]],
  ["bottom", (w, h) => [w / 2, h - near]],
];

for (const [name, at] of edges) {
  test(`a slow press on the ${name} edge still clicks @interaction`, async ({ page }) => {
    await open(page, "button--accent");
    const button = page.locator("#storybook-root button");
    // Whole pixels, so that the point is in the button in every engine.
    await button.evaluate((el) => {
      Object.assign(el.style, { position: "fixed", left: "40px", top: "40px", inlineSize: "120px" });
      el.addEventListener("click", () => (document.title = `clicks ${Number(document.title.slice(7) || 0) + 1}`));
      document.title = "";
    });
    const box = (await button.boundingBox())!;
    const [x, y] = at(box.width, box.height);
    await page.mouse.move(box.x + x, box.y + y);
    await page.mouse.down();
    await page.waitForTimeout(250);
    await page.mouse.up();
    await expect(page).toHaveTitle("clicks 1");
  });
}

test("a button lets go when the pointer slides off, and is not clicked @interaction", async ({ page }) => {
  await open(page, "button--accent");
  const button = page.locator("#storybook-root button");
  const rest = await width(button);
  await button.evaluate((el) => el.addEventListener("click", () => (document.title = "clicked")));
  await hold(page, button);
  await expect.poll(() => width(button)).toBeCloseTo(rest - 4, 1);
  await page.mouse.move(700, 500);
  await expect.poll(() => width(button)).toBe(rest);
  await page.mouse.up();
  await expect(page).not.toHaveTitle("clicked");
});

test("Enter moves nothing: it acts at once @interaction", async ({ page }) => {
  await open(page, "button--accent");
  const button = page.locator("#storybook-root button");
  const rest = await width(button);
  await button.focus();
  await page.keyboard.down("Enter");
  await page.waitForTimeout(200);
  expect(await width(button)).toBe(rest);
  await page.keyboard.up("Enter");
});

test("Space holds a button down @interaction", async ({ page }) => {
  notIn(["firefox"], "looks at a button held with Space, which in Firefox is never :active (seen in Firefox 162 too)");
  await open(page, "button--accent");
  const button = page.locator("#storybook-root button");
  const rest = await width(button);
  await button.focus();
  await page.keyboard.down("Space");
  await expect.poll(() => width(button)).toBeCloseTo(rest - 4, 1);
  await page.keyboard.up("Space");
  await expect.poll(() => width(button)).toBe(rest);
});

const stays: [name: string, story: string, target: (page: Page) => Locator][] = [
  ["Buy", "button--buy-and-sell", (page) => first(page, "Buy")],
  ["Sell", "button--buy-and-sell", (page) => first(page, "Sell")],
  ["a disabled Button", "button--disabled", (page) => page.locator("#storybook-root button")],
  ["an aria-disabled Button", "button--aria-disabled", (page) => page.locator('#storybook-root [aria-disabled="true"]').first()],
  ["a busy Button", "button--busy", (page) => page.locator('#storybook-root [aria-busy="true"], #storybook-root [aria-disabled="true"]').first()],
  ["a button in a ButtonGroup", "buttongroup--variants", (page) => page.locator("#storybook-root button").first()],
];

for (const [name, story, target] of stays) {
  test(`${name} does not move under a press @interaction`, async ({ page }) => {
    await open(page, story);
    const el = target(page);
    const rest = await width(el);
    await hold(page, el);
    await page.waitForTimeout(200);
    expect(await width(el)).toBe(rest);
    await page.mouse.up();
  });
}

test("with reduced motion, or the token at 0, nothing gives @interaction", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await open(page, "button--accent");
  const button = page.locator("#storybook-root button");
  const rest = await width(button);
  const held = async () => {
    await hold(page, button);
    await page.waitForTimeout(200);
    const now = await width(button);
    await page.mouse.up();
    return now;
  };
  expect(await held()).toBe(rest);
  // An app's own value on the control does not bring it back.
  await button.evaluate((el) => el.style.setProperty("--psi-press-give", "3px"));
  expect(await held()).toBe(rest);
  await button.evaluate((el) => el.style.removeProperty("--psi-press-give"));

  await page.emulateMedia({ reducedMotion: "no-preference" });
  expect(await held()).toBeCloseTo(rest - 4, 1);
  await still(page);

  await page.evaluate(() => document.documentElement.style.setProperty("--psi-press-give", "0px"));
  expect(await held()).toBe(rest);
});

test("two quick presses are two clicks, and it ends at rest @interaction", async ({ page }) => {
  await open(page, "button--accent");
  const button = page.locator("#storybook-root button");
  const rest = await width(button);
  await button.evaluate((el) => el.addEventListener("click", () => (document.title += "x")));
  await page.evaluate(() => (document.title = ""));
  await hold(page, button);
  await page.mouse.up();
  await page.mouse.down();
  await page.mouse.up();
  await expect(page).toHaveTitle("xx");
  await still(page);
  expect(await width(button)).toBe(rest);
});

/** A popup is anchored to the wrapper around its button, which does not scale. */
for (const [name, story, target, popup] of [
  ["a menu", "card--pressable-controls", (page: Page) => page.getByRole("button", { name: "More" }), '[role="menu"]'],
  ["a menu in a group", "buttongroup--parts", (page: Page) => page.locator('#storybook-root button[aria-haspopup="menu"]').first(), '[role="menu"]'],
] as const) {
  test(`${name} opens where it stays while its button springs back @interaction`, async ({ page }) => {
    await open(page, story);
    await page.evaluate((selector) => {
      const seen: number[] = [];
      Object.assign(window, { seen });
      const look = () => {
        const box = document.querySelector(selector)?.getBoundingClientRect();
        if (box?.width) seen.push(box.left);
        requestAnimationFrame(look);
      };
      look();
    }, popup);
    await hold(page, target(page));
    await page.waitForTimeout(200);
    await page.mouse.up();
    await expect(page.locator(popup).first()).toBeVisible();
    await page.waitForTimeout(500);
    const seen = await page.evaluate(() => (window as unknown as { seen: number[] }).seen);
    expect(seen.length).toBeGreaterThan(4);
    expect(Math.max(...seen) - Math.min(...seen)).toBeLessThan(0.01);
  });
}

test("a slow press anywhere on a chip clicks, its round ends included @interaction", async ({ page }) => {
  await open(page, "chip--groups");
  const chip = first(page, "Paid");
  await chip.evaluate((el) => {
    Object.assign(el.style, { position: "fixed", left: "40px", top: "40px" });
    const presses = { down: 0, click: 0 };
    Object.assign(window, { presses });
    el.addEventListener("pointerdown", () => presses.down++);
    el.addEventListener("click", () => presses.click++);
  });
  await page.mouse.move(400, 400);
  const points = await chip.evaluate((el) => {
    const box = el.getBoundingClientRect();
    const found: [number, number][] = [];
    // The first point in the chip on each line down its left end, and two further in.
    for (let y = box.top + 2; y < box.bottom; y += 5) {
      let x = box.left;
      while (!el.contains(document.elementFromPoint(x, y))) x += 0.25;
      found.push([x + 0.25, y], [x + 1.5, y], [x + 2.5, y]);
    }
    return found;
  });
  expect(points.length).toBeGreaterThan(10);
  for (const [x, y] of points) {
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.waitForTimeout(180);
    await page.mouse.up();
    await still(page);
  }
  // Firefox and WebKit round the place of a press, so at the rim some reach no chip at all.
  const { down, click } = await page.evaluate(() => (window as unknown as { presses: { down: number; click: number } }).presses);
  expect(down).toBeGreaterThan(10);
  expect(click).toBe(down);
});
