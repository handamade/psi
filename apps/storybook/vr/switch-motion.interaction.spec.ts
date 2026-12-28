import { test, expect } from "@playwright/test";
import type { Page } from "@playwright/test";

/** D229: the thumb travels with `translate`, lands on the spring and stretches
 * while it is held. D240: under the pointer it leans by half of that. Places are in px
 * from the track's left edge. */

test.describe.configure({ mode: "parallel" });

const STATES = "/iframe.html?id=components-switch--states&globals=theme:light";
const OFF = { left: 2, right: 18 };
const ON = { left: 18, right: 34 };

async function open(page: Page, dir: "ltr" | "rtl" = "ltr") {
  await page.goto(STATES, { waitUntil: "networkidle" });
  await page.evaluate((d) => (document.documentElement.dir = d), dir);
  await still(page);
}

const still = (page: Page) => page.evaluate(() => Promise.allSettled(document.getAnimations().map((a) => a.finished)));
const label = (page: Page, name: string) => page.locator("label").filter({ has: page.getByText(name, { exact: true }) });

const thumb = (page: Page, name: string) =>
  label(page, name).locator("[aria-hidden] > span").evaluate((el) => {
    const track = el.parentElement!.getBoundingClientRect();
    const box = el.getBoundingClientRect();
    const px = (n: number) => Math.round(n * 100) / 100;
    return { left: px(box.left - track.left), right: px(box.right - track.left) };
  });

async function press(page: Page, name: string) {
  const box = (await label(page, name).boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
}

const mirror = ({ left, right }: { left: number; right: number }) => ({ left: 36 - right, right: 36 - left });

for (const dir of ["ltr", "rtl"] as const) {
  const at = (place: { left: number; right: number }) => (dir === "ltr" ? place : mirror(place));

  test(`the thumb rests where it did, ${dir} @interaction`, async ({ page }) => {
    await open(page, dir);
    for (const name of ["Off", "Disabled off"]) expect(await thumb(page, name)).toEqual(at(OFF));
    for (const name of ["On", "Disabled on"]) expect(await thumb(page, name)).toEqual(at(ON));
  });

  test(`held, it stretches toward where it goes, and lands there, ${dir} @interaction`, async ({ page }) => {
    await open(page, dir);
    await press(page, "Off");
    await expect.poll(() => thumb(page, "Off")).toEqual(at({ left: 2, right: 22 }));
    await page.mouse.up();
    await still(page);
    expect(await thumb(page, "Off")).toEqual(at(ON));

    await press(page, "Off");
    await expect.poll(() => thumb(page, "Off")).toEqual(at({ left: 14, right: 34 }));
    await page.mouse.up();
    await still(page);
    expect(await thumb(page, "Off")).toEqual(at(OFF));
  });
}

test("let go, it leaves from where it was held, passes its place by under 1px and settles @interaction", async ({ page }) => {
  await open(page);
  await press(page, "Off");
  await expect.poll(() => thumb(page, "Off")).toEqual({ left: 2, right: 22 });
  // Stops the movement as it starts, so that it can be read at any moment.
  await label(page, "Off").locator("[aria-hidden] > span").evaluate((el) =>
    el.addEventListener("transitionrun", () => el.getAnimations().forEach((a) => a.pause())),
  );
  await page.mouse.up();
  const run = await label(page, "Off").locator("[aria-hidden] > span").evaluate(async (el) => {
    while (el.getAnimations().length === 0) await new Promise(requestAnimationFrame);
    await new Promise(requestAnimationFrame);
    const moves = el.getAnimations() as CSSTransition[];
    const track = el.parentElement!.getBoundingClientRect().left;
    const places: { left: number; right: number }[] = [];
    for (let t = 0; t <= 350; t += 5) {
      for (const move of moves) move.currentTime = t;
      const box = el.getBoundingClientRect();
      places.push({ left: box.left - track, right: box.right - track });
    }
    return { places, moved: moves.map((move) => move.transitionProperty) };
  });
  // Nothing that needs a layout.
  expect(run.moved.filter((p) => !/^(translate|scale|background-color|border-.*-radius)$/.test(p))).toEqual([]);
  expect(run.moved).toContain("translate");

  const { places } = run;
  expect(places[0]!.left).toBeCloseTo(2, 1);
  expect(places[0]!.right).toBeCloseTo(22, 1);
  const furthest = Math.max(...places.map((p) => p.left));
  expect(furthest).toBeGreaterThan(18.2);
  expect(furthest).toBeLessThan(19);
  // In the track all the way.
  expect(Math.min(...places.map((p) => p.left))).toBeGreaterThan(1.9);
  expect(Math.max(...places.map((p) => p.right))).toBeLessThan(36);
  expect(places.at(-1)!.left).toBeCloseTo(18, 1);
  // One movement: no step of 5ms is longer than 2px.
  for (let i = 1; i < places.length; i++) expect(Math.abs(places[i]!.left - places[i - 1]!.left)).toBeLessThan(2);
});

test("two very quick presses leave it where it was @interaction", async ({ page }) => {
  await open(page);
  const input = label(page, "Off").getByRole("switch");
  await press(page, "Off");
  await page.mouse.up();
  await page.mouse.down();
  await page.mouse.up();
  await expect(input).not.toBeChecked();
  await still(page);
  expect(await thumb(page, "Off")).toEqual(OFF);
});

test("Space holds it, and it changes on release @interaction", async ({ page }) => {
  await open(page);
  const input = label(page, "Off").getByRole("switch");
  await input.focus();
  await page.keyboard.down("Space");
  await expect.poll(() => thumb(page, "Off")).toEqual({ left: 2, right: 22 });
  await page.keyboard.up("Space");
  await expect(input).toBeChecked();
  await still(page);
  expect(await thumb(page, "Off")).toEqual(ON);
});

test("a disabled switch does not stretch @interaction", async ({ page }) => {
  await open(page);
  await press(page, "Disabled off");
  await page.waitForTimeout(200);
  expect(await thumb(page, "Disabled off")).toEqual(OFF);
  await page.mouse.up();
});

test("with reduced motion it does not stretch, and is there at once @interaction", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await open(page);
  await press(page, "Off");
  await page.waitForTimeout(100);
  expect(await thumb(page, "Off")).toEqual(OFF);
  await page.mouse.up();
  await page.waitForTimeout(50);
  expect(await thumb(page, "Off")).toEqual(ON);
});

test("a bare 0 for the give is 0px: the thumb of a held switch stays @interaction", async ({ page }) => {
  await open(page);
  await page.evaluate(() => document.documentElement.style.setProperty("--psi-press-give", "0"));
  await press(page, "On");
  await page.waitForTimeout(200);
  expect(await thumb(page, "On")).toEqual(ON);
  await page.mouse.up();
});

async function hover(page: Page, name: string) {
  const box = (await label(page, name).boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
}
const away = (page: Page) => page.mouse.move(1, 1);

for (const dir of ["ltr", "rtl"] as const) {
  const at = (place: { left: number; right: number }) => (dir === "ltr" ? place : mirror(place));

  test(`under the pointer it leans half as far, and the press takes it on, ${dir} @interaction`, async ({ page }) => {
    await open(page, dir);
    await hover(page, "Off");
    await expect.poll(() => thumb(page, "Off")).toEqual(at({ left: 2, right: 20 }));
    await page.mouse.down();
    await expect.poll(() => thumb(page, "Off")).toEqual(at({ left: 2, right: 22 }));
    await page.mouse.up();
    await still(page);
    // Round, though the pointer is still there.
    expect(await thumb(page, "Off")).toEqual(at(ON));
    await away(page);
    await still(page);
    expect(await thumb(page, "Off")).toEqual(at(ON));
    await hover(page, "Off");
    await expect.poll(() => thumb(page, "Off")).toEqual(at({ left: 16, right: 34 }));
    await away(page);
    await expect.poll(() => thumb(page, "Off")).toEqual(at(ON));
  });
}

test("it leans in without passing its place, and nothing asks for a layout @interaction", async ({ page }) => {
  await open(page);
  const part = label(page, "On").locator("[aria-hidden] > span");
  await part.evaluate((el) => el.addEventListener("transitionrun", () => el.getAnimations().forEach((a) => a.pause())));
  await hover(page, "On");
  const run = await part.evaluate(async (el) => {
    while (el.getAnimations().length === 0) await new Promise(requestAnimationFrame);
    await new Promise(requestAnimationFrame);
    const moves = el.getAnimations() as CSSTransition[];
    const track = el.parentElement!.getBoundingClientRect().left;
    const places: { left: number; right: number }[] = [];
    for (let t = 0; t <= 200; t += 5) {
      for (const move of moves) move.currentTime = t;
      const box = el.getBoundingClientRect();
      places.push({ left: box.left - track, right: box.right - track });
    }
    return { places, moved: moves.map((move) => move.transitionProperty) };
  });
  expect(run.moved.filter((p) => !/^(translate|scale|border-.*-radius)$/.test(p))).toEqual([]);
  expect(Math.min(...run.places.map((p) => p.left))).toBeGreaterThan(15.95);
  expect(run.places.at(-1)!.left).toBeCloseTo(16, 1);
  // The edge it stands on stays.
  for (const { right } of run.places) expect(right).toBeCloseTo(34, 1);
});

test("changed by a key under the pointer, it lands round @interaction", async ({ page }) => {
  await open(page);
  await hover(page, "Off");
  await expect.poll(() => thumb(page, "Off")).toEqual({ left: 2, right: 20 });
  const input = label(page, "Off").getByRole("switch");
  await input.focus();
  await page.keyboard.press("Space");
  await expect(input).toBeChecked();
  await still(page);
  expect(await thumb(page, "Off")).toEqual(ON);
});

test("over a link in its label it does not lean @interaction", async ({ page }) => {
  await open(page);
  await label(page, "Off").evaluate((el) => {
    const link = Object.assign(document.createElement("a"), { href: "#terms", textContent: "Terms" });
    el.lastElementChild!.append(" ", link);
  });
  const row = page.locator("label").filter({ has: page.getByRole("link", { name: "Terms" }) });
  await row.getByRole("link").hover();
  await page.waitForTimeout(300);
  const width = () => row.locator("[aria-hidden] > span").evaluate((el) => Math.round(el.getBoundingClientRect().width * 100) / 100);
  expect(await width()).toBe(16);
  await row.locator("[aria-hidden]").hover();
  await expect.poll(width).toBe(18);
});

test("when what was under the pointer is taken out, it does not stay leaning @interaction", async ({ page }) => {
  await open(page);
  // The browser then never says that the pointer left.
  const more = await label(page, "Off").evaluateHandle((el) => {
    const part = document.createElement("span");
    part.style.cssText = "display:inline-block;inline-size:120px;block-size:20px";
    el.lastElementChild!.append(part);
    return part;
  });
  await more.hover();
  await expect.poll(() => thumb(page, "Off")).toEqual({ left: 2, right: 20 });
  await more.evaluate((el) => el.remove());
  await away(page);
  await expect.poll(() => thumb(page, "Off")).toEqual(OFF);
});

test("disabled, with reduced motion or with no give, it does not lean @interaction", async ({ page }) => {
  await open(page);
  await hover(page, "Disabled off");
  await page.waitForTimeout(300);
  expect(await thumb(page, "Disabled off")).toEqual(OFF);
  await page.evaluate(() => document.documentElement.style.setProperty("--psi-press-give", "0px"));
  await hover(page, "Off");
  await page.waitForTimeout(300);
  expect(await thumb(page, "Off")).toEqual(OFF);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await open(page);
  await away(page);
  await hover(page, "Off");
  await page.waitForTimeout(100);
  expect(await thumb(page, "Off")).toEqual(OFF);
});

test("a tap does not leave it leaning @interaction", async ({ browser, browserName, baseURL }) => {
  test.skip(browserName === "firefox", "Playwright's Firefox has no touch");
  const context = await browser.newContext({ hasTouch: true, baseURL });
  const page = await context.newPage();
  await open(page);
  await label(page, "Off").tap();
  await expect(label(page, "Off").getByRole("switch")).toBeChecked();
  // The tap holds it for a moment.
  await expect.poll(() => thumb(page, "Off")).toEqual(ON);
  await context.close();
});
