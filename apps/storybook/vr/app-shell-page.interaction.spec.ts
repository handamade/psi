import { test, expect } from "@playwright/test";
import type { Page } from "@playwright/test";

/** D213 — the page inside an AppShell: text that must not stretch it, banners
 * that stay, and a largest width. jsdom lays nothing out and scrolls nothing. */

const open = async (page: Page, id: string) => {
  await page.goto(`/iframe.html?id=components-appshell--${id}&globals=theme:light`, { waitUntil: "networkidle" });
  await expect(page.locator("#main")).toBeVisible();
};
const frames = (page: Page) =>
  page.evaluate(async () => { for (let i = 0; i < 3; i++) await new Promise(requestAnimationFrame); });

test("hidden text below the fold does not make the document scroll @interaction", async ({ page }) => {
  await open(page, "hidden-text-below-the-fold");
  const height = () => page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight);
  expect(await height()).toBe(0);
  await page.locator("#main").evaluate((el) => { el.scrollTop = el.scrollHeight; });
  expect(await height()).toBe(0);
});

test("a menu that hangs out of an app's own header still lies over the page @interaction", async ({ page }) => {
  await open(page, "default");
  const over = await page.evaluate(() => {
    const cell = document.querySelector("header")!.parentElement!;
    const own = document.createElement("div");
    own.innerHTML = '<div style="height:40px"></div><div id="hang" style="position:absolute;top:40px;left:400px;width:200px;height:120px;background:red"></div>';
    cell.replaceChildren(own);
    const r = document.getElementById("hang")!.getBoundingClientRect();
    return document.elementFromPoint(r.left + 20, r.bottom - 10)!.id;
  });
  expect(over).toBe("hang");
});

test("the last button of a header wider than the window can be brought into view @interaction", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 });
  await open(page, "brand-aligned");
  const last = page.locator("header").getByRole("button", { name: "Account" });
  // The story has to be too wide here, or the test proves nothing.
  expect(await last.evaluate((el) => el.getBoundingClientRect().right)).toBeGreaterThan(360);
  const right = () => last.evaluate((el) => el.getBoundingClientRect().right);
  await page.evaluate(() => window.scrollTo(9999, 0));
  // Its edge is on half a pixel, and a window scrolls by whole ones.
  await expect.poll(right).toBeLessThan(361);
});

test("the frame leaves the page where the document paints it: Safari ignores order for that @interaction", async ({ page }) => {
  await open(page, "default");
  const [main, sidebar, header] = await page.evaluate(() => {
    const cell = document.querySelector("header")!.parentElement!;
    return [document.getElementById("main")!, document.getElementById("sidebar")!, cell].map((el) => {
      const css = getComputedStyle(el);
      return [css.position, css.order, css.zIndex];
    });
  });
  expect(main).toEqual(["static", "0", "auto"]);
  expect(sidebar).toEqual(["static", "0", "auto"]);
  // Positioned for its own ring (D171), and no stacking context.
  expect(header).toEqual(["relative", "0", "auto"]);
});

for (const [id, name] of [["checkbox--default", "checkbox"], ["radiogroup--horizontal", "radio"], ["switch--default", "switch"]]) {
  test(`focus on a ${name} below the fold of a scrolling box scrolls to it @interaction`, async ({ page }) => {
    await page.goto(`/iframe.html?id=components-${id}&globals=theme:light`, { waitUntil: "networkidle" });
    await page.getByRole(name as "checkbox").first().waitFor({ state: "attached" });
    const label = await page.getByRole(name as "checkbox").first().evaluate((el) => el.closest("label")!.outerHTML);
    await page.evaluate((html) => {
      const box = document.createElement("div");
      box.id = "box";
      box.style.cssText = "block-size:300px;overflow:auto";
      box.innerHTML = `<div style="block-size:2000px"></div>${html}`;
      document.body.replaceChildren(box);
      box.querySelector("input")!.focus();
    }, label);
    await expect.poll(() => page.locator("#box").evaluate((el) => el.scrollTop)).toBeGreaterThan(1000);
  });
}

const banner = (page: Page) =>
  page.evaluate(() => {
    const main = document.getElementById("main")!;
    const wrap = main.querySelector<HTMLElement>("[data-psi-app-shell-banner]")!;
    const heading = main.querySelector("h1")!;
    const box = main.getBoundingClientRect();
    const r = wrap.getBoundingClientRect();
    return {
      top: r.top - box.top,
      wide: Math.round(r.width) === main.clientWidth,
      bottom: r.bottom - box.top - parseFloat(getComputedStyle(wrap).paddingBottom),
      heading: heading.getBoundingClientRect().top - box.top + main.scrollTop,
      mark: main.hasAttribute("data-psi-banner-sticky"),
      background: getComputedStyle(wrap).backgroundColor,
    };
  });

test("sticky banners stay at main's top, edge to edge, and the page starts where it did @interaction", async ({ page }) => {
  await open(page, "sticky-banner");
  const main = page.locator("#main");
  await main.evaluate((el) => { el.scrollTop = 0; });
  const sticky = await banner(page);
  // The same page without the mark: nothing may have moved.
  await main.evaluate((el) => el.removeAttribute("data-psi-banner-sticky"));
  const plain = await banner(page);
  expect({ ...sticky, mark: false, background: plain.background }).toEqual(plain);
  await open(page, "sticky-banner");
  await main.evaluate((el) => { el.scrollTop = 600; });
  const scrolled = await banner(page);
  expect(scrolled).toMatchObject({ top: 0, wide: true, mark: true });
  expect(scrolled.background).not.toBe("rgba(0, 0, 0, 0)");
});

test("no focused link in the page is under the sticky banners, down and back up @interaction", async ({ page }) => {
  await open(page, "sticky-banner");
  await page.locator("#main").evaluate((el) => { el.scrollTop = 0; });
  const { bottom } = await banner(page);
  const links = page.locator("#main p a");
  await links.first().focus();
  const count = await links.count();
  for (const key of ["Tab", "Shift+Tab"]) {
    for (let i = 1; i < count; i++) {
      await page.keyboard.press(key);
      const top = await page.evaluate(() =>
        document.activeElement!.getBoundingClientRect().top - document.getElementById("main")!.getBoundingClientRect().top);
      expect(top, `${key} ${i}`).toBeGreaterThanOrEqual(bottom);
    }
  }
});

test("the page is pressed in the gap under the banners, and a banner's button works @interaction", async ({ page }) => {
  await open(page, "sticky-banner");
  await page.locator("#main").evaluate((el) => { el.scrollTop = 600; });
  const hit = await page.evaluate(() => {
    const wrap = document.querySelector("[data-psi-app-shell-banner]")!;
    const r = wrap.getBoundingClientRect();
    const at = (y: number) => wrap.contains(document.elementFromPoint(r.left + 60, y));
    return { banner: at(r.top + 10), gap: at(r.bottom - 6) };
  });
  expect(hit).toEqual({ banner: true, gap: false });
  await page.getByRole("button", { name: "Refresh" }).click({ trial: true });
});

test("banners that would take more than half of main scroll away @interaction", async ({ page }) => {
  await page.setViewportSize({ width: 1000, height: 240 });
  await open(page, "sticky-banner");
  expect((await banner(page)).mark).toBe(false);
  await page.locator("#main").evaluate((el) => { el.scrollTop = 200; });
  expect((await banner(page)).top).toBeLessThan(0);
  await page.setViewportSize({ width: 1000, height: 800 });
  await frames(page);
  expect((await banner(page)).mark).toBe(true);
});

test("focused, main shows its ring over the sticky banners @interaction", async ({ page }) => {
  await open(page, "sticky-banner");
  await page.keyboard.press("F6");
  while (!(await page.evaluate(() => document.activeElement?.id === "main"))) await page.keyboard.press("F6");
  const ring = await page.locator("[data-psi-app-shell-banner]").evaluate((el) => {
    const css = getComputedStyle(el, "::after");
    return [css.outlineStyle, css.outlineWidth === getComputedStyle(document.getElementById("main")!).outlineWidth];
  });
  expect(ring).toEqual(["solid", true]);
});

test("pageMaxWidth centres the page; the banner and the scroller keep main's width @interaction", async ({ page }) => {
  const read = () =>
    page.evaluate(() => {
      const main = document.getElementById("main")!;
      const box = main.getBoundingClientRect();
      const col = main.querySelector("h1")!.closest("main > div")!.getBoundingClientRect();
      return {
        width: Math.round(col.width),
        off: Math.abs(col.left - box.left - (box.left + main.clientWidth - col.right)),
        wide: Math.round(main.querySelector("[data-psi-app-shell-banner]")!.getBoundingClientRect().width) === main.clientWidth,
        over: main.scrollWidth - main.clientWidth,
      };
    });
  await page.setViewportSize({ width: 1280, height: 800 });
  await open(page, "page-max-width");
  const wide = await read();
  expect(wide).toMatchObject({ width: 560, wide: true, over: 0 });
  expect(wide.off).toBeLessThanOrEqual(1);
  // Narrower than the limit: the page is main less its padding, as without it.
  await page.setViewportSize({ width: 700, height: 800 });
  const narrow = await read();
  expect(narrow.width).toBeLessThan(560);
  expect(narrow.over).toBe(0);
});

test("a page that fills main's height still does under Infinity @interaction", async ({ page }) => {
  await open(page, "page-max-width");
  const { before, after } = await page.evaluate(() => {
    const box = document.querySelector("main h1")!.closest("main > div") as HTMLElement;
    const fill = document.createElement("div");
    fill.style.blockSize = "100%";
    box.replaceChildren(fill);
    const before = fill.offsetHeight;
    // What Infinity's class sets.
    box.style.display = "contents";
    return { before, after: fill.offsetHeight };
  });
  expect(before).toBe(0);
  expect(after).toBeGreaterThan(300);
});

test("on paper sticky banners stand where the page starts @interaction", async ({ page }) => {
  await open(page, "sticky-banner");
  await page.locator("#main").evaluate((el) => { el.scrollTop = 600; });
  await page.emulateMedia({ media: "print" });
  await frames(page);
  const { position, over } = await page.evaluate(() => {
    const wrap = document.querySelector("[data-psi-app-shell-banner]")!;
    return {
      position: getComputedStyle(wrap).position,
      over: wrap.getBoundingClientRect().bottom - document.querySelector("main h1")!.getBoundingClientRect().top,
    };
  });
  expect(position).toBe("static");
  expect(over).toBeLessThanOrEqual(0);
});
