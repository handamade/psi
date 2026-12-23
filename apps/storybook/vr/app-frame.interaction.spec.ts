import { test, expect } from "@playwright/test";
import type { Page } from "@playwright/test";

/** D185 — the frame theme and the page banners, proven in a browser: jsdom
 * paints nothing, lays nothing out and has no first paint to flash. */

const story = (id: string, theme = "light") => `/iframe.html?id=components-appshell--${id}&globals=theme:${theme}`;
const open = (page: Page, id: string, theme?: string) => page.goto(story(id, theme), { waitUntil: "networkidle" });

const THEMES = ["light", "dark", "acme", "ember"];

/** The frame's four surfaces, and what they should be. */
const look = (page: Page) =>
  page.evaluate(() => {
    const css = (el: Element) => getComputedStyle(el);
    const main = document.getElementById("main") as HTMLElement;
    const root = main.parentElement as HTMLElement;
    const bar = document.querySelector("header") as HTMLElement;
    const resolved = (parent: Element, name: string) => {
      const probe = document.createElement("div");
      probe.style.background = `var(${name})`;
      parent.append(probe);
      const value = css(probe).backgroundColor;
      probe.remove();
      return value;
    };
    return {
      frame: css(root.firstElementChild as Element).backgroundColor,
      header: css(bar).backgroundColor,
      headerLine: css(bar).borderBottomWidth,
      sidebar: css(document.getElementById("sidebar") as HTMLElement).backgroundColor,
      main: css(main).backgroundColor,
      radius: css(main).borderStartStartRadius,
      page: resolved(document.body, "--psi-bg-primary"),
      raised: resolved(bar, "--psi-bg-secondary"),
    };
  });

for (const theme of THEMES) {
  test(`frameTheme paints one opaque colour on the header, the sidebar and the frame, in ${theme} @interaction`, async ({ page }) => {
    await open(page, "frame-theme", theme);
    const p = await look(page);
    expect(p.frame).toBe(p.raised);
    expect(p.header).toBe(p.frame);
    expect(p.sidebar).toBe(p.frame);
    expect(p.frame).not.toMatch(/\/|rgba/); // no alpha
    expect(p.headerLine).toBe("0px");
    expect(p.main).toBe(p.page);
    // A dark page in a dark frame still has a frame to see.
    expect(p.main).not.toBe(p.frame);
    expect(p.radius).toBe("12px");
  });
}

/** The parts fill the shell with nothing between or under them. */
const boxes = (page: Page) =>
  page.evaluate(() => {
    const box = (el: Element) => {
      const r = el.getBoundingClientRect();
      return { x: r.left, y: r.top, right: r.right, bottom: r.bottom };
    };
    const main = document.getElementById("main") as HTMLElement;
    return {
      frame: box((main.parentElement as HTMLElement).firstElementChild as Element),
      header: box((document.querySelector("header") as Element).parentElement as Element),
      sidebar: box(document.getElementById("sidebar") as Element),
      main: box(main),
      viewport: { width: document.documentElement.clientWidth, height: window.innerHeight },
      radius: getComputedStyle(main).borderStartStartRadius,
      scrolls: document.documentElement.scrollHeight > document.documentElement.clientHeight,
    };
  });

for (const dir of ["ltr", "rtl"]) {
  test(`the framed parts keep their places, open and closed, in ${dir} @interaction`, async ({ page }) => {
    await open(page, "frame-theme");
    await page.evaluate((d) => (document.documentElement.dir = d), dir);
    const o = await boxes(page);
    expect(o.frame).toEqual({ x: 0, y: 0, right: o.viewport.width, bottom: o.viewport.height });
    expect(o.header).toMatchObject({ x: 0, y: 0, right: o.viewport.width });
    expect(o.main.y).toBe(o.header.bottom);
    expect(o.sidebar.y).toBe(o.header.bottom);
    if (dir === "ltr") {
      expect(o.sidebar).toMatchObject({ x: 0, right: 256 });
      expect(o.main).toMatchObject({ x: 256, right: o.viewport.width });
    } else {
      expect(o.sidebar).toMatchObject({ x: o.viewport.width - 256, right: o.viewport.width });
      expect(o.main).toMatchObject({ x: 0, right: o.viewport.width - 256 });
    }
    expect(o.scrolls).toBe(false);

    await page.getByRole("button", { name: "Menu" }).click();
    const c = await boxes(page);
    expect(c.main).toEqual({ ...o.main, x: 0, right: o.viewport.width });
    expect(c.radius).toBe("0px");
  });
}

test("a sliding sidebar slides in the frame too @interaction", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await open(page, "frame-theme-sliding");
  expect((await boxes(page)).main.x).toBe(256);
  await page.getByRole("button", { name: "Menu" }).click();
  await expect.poll(async () => (await boxes(page)).main.x).toBe(0);
  expect((await boxes(page)).radius).toBe("0px");
});

/** Contrast of the focused element's ring against a surface, both read from
 * pixels so any colour syntax works. */
const ringContrast = (page: Page, surface: string) =>
  page.evaluate((selector) => {
    const ctx = Object.assign(document.createElement("canvas"), { width: 1, height: 1 }).getContext("2d")!;
    const luminance = (colour: string) => {
      ctx.clearRect(0, 0, 1, 1);
      ctx.fillStyle = colour;
      ctx.fillRect(0, 0, 1, 1);
      const [r, g, b] = [...ctx.getImageData(0, 0, 1, 1).data].map((v) => {
        const c = v / 255;
        return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
      });
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    const active = document.activeElement as HTMLElement;
    const style = getComputedStyle(active);
    const a = luminance(style.outlineColor);
    const b = luminance(getComputedStyle(document.querySelector(selector) as Element).backgroundColor);
    return {
      on: active.id || active.className || active.tagName,
      style: style.outlineStyle,
      ratio: (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05),
    };
  }, surface);

for (const theme of THEMES) {
  test(`every focus ring on the frame is visible on its colour, in ${theme} @interaction`, async ({ page }) => {
    await open(page, "frame-theme", theme);
    // Tab reaches the skip link, then the Menu toggle, then the brand.
    for (const stop of ["skip link", "Menu", "brand"]) {
      await page.keyboard.press("Tab");
      const ring = await ringContrast(page, "header");
      expect(ring.style, stop).toBe("solid");
      expect(ring.ratio, stop).toBeGreaterThanOrEqual(3);
    }
    // F6 from the header's content goes on to the sidebar; Shift+F6 comes back.
    await page.keyboard.press("F6");
    const sidebar = await ringContrast(page, "#sidebar");
    expect(sidebar.on).toBe("sidebar");
    expect(sidebar.style).toBe("solid");
    expect(sidebar.ratio).toBeGreaterThanOrEqual(3);
    await page.keyboard.press("Shift+F6");
    const header = await ringContrast(page, "header");
    expect(header.on).toMatch(/header/);
    expect(header.style).toBe("solid");
    expect(header.ratio).toBeGreaterThanOrEqual(3);
    // And main's own ring is the page's, on the page's surface.
    await page.keyboard.press("F6");
    await page.keyboard.press("F6");
    const main = await ringContrast(page, "#main");
    expect(main.on).toBe("main");
    expect(main.ratio).toBeGreaterThanOrEqual(3);
  });
}

/** Records every layout shift, and every frame in which the page's heading was
 * somewhere, from before the page's own scripts run. */
const record = (page: Page) =>
  page.addInitScript(() => {
    const w = window as unknown as { shifts: number[]; tops: number[] };
    w.shifts = [];
    w.tops = [];
    new PerformanceObserver((list) => {
      for (const e of list.getEntries()) w.shifts.push((e as unknown as { value: number }).value);
    }).observe({ type: "layout-shift", buffered: true });
    const frame = () => {
      const h1 = document.querySelector("#main h1");
      if (h1) w.tops.push(h1.getBoundingClientRect().top);
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  });
const tops = (page: Page) => page.evaluate(() => [...new Set((window as unknown as { tops: number[] }).tops)]);
const forget = (page: Page) =>
  page.evaluate(() => {
    const w = window as unknown as { shifts: number[]; tops: number[] };
    w.shifts.length = 0;
    w.tops.length = 0;
  });
const settle = (page: Page) =>
  page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(r)))));

test("page banners are in place in the first frame that shows the page @interaction", async ({ page }) => {
  await record(page);
  await open(page, "page-banners");
  await settle(page);
  // One position only: the heading never stood where the banners now are.
  expect(await tops(page)).toHaveLength(1);
});

test("page banners touch by default, sit edge to edge, and part by the gap token @interaction", async ({ page }) => {
  await open(page, "page-banners");
  const read = () =>
    page.evaluate(() => {
      const main = document.getElementById("main") as HTMLElement;
      const m = main.getBoundingClientRect();
      const wrapper = main.firstElementChild as HTMLElement;
      const [a, b] = [...(wrapper.lastElementChild as HTMLElement).children].map((el) => el.getBoundingClientRect());
      const h1 = (main.querySelector("h1") as HTMLElement).getBoundingClientRect();
      return {
        top: a.top - m.top,
        left: a.left - m.left,
        right: m.left + main.clientWidth - a.right,
        between: b.top - a.bottom,
        below: h1.top - b.bottom,
      };
    });
  expect(await read()).toEqual({ top: 0, left: 0, right: 0, between: 0, below: 24 });
  await page.locator("#main").evaluate((el) => el.style.setProperty("--psi-app-shell-banner-gap", "4px"));
  expect((await read()).between).toBe(4);
});

test("a page's banner comes with the page and leaves with it, in one frame each time @interaction", async ({ page }) => {
  await record(page);
  await open(page, "page-change");
  const slot = page.locator("#main > div");
  const go = async (name: string) => {
    await forget(page);
    await page.getByRole("button", { name, exact: true }).click();
    await settle(page);
  };

  // Billing raises none: no wrapper, and the heading is the page's first element.
  await expect(slot).toHaveCount(0);
  const [plain] = await tops(page);

  await go("Orders");
  await expect(slot).toHaveCount(1);
  await expect(slot).toContainText("Orders are an hour old");
  // Two positions at most: before the click and after it, nothing between.
  const [withBanner] = (await tops(page)).filter((t) => t !== plain);
  expect((await tops(page)).filter((t) => t !== plain && t !== withBanner)).toEqual([]);

  // Page to page, one banner for another: the heading never moves.
  await go("Users");
  await expect(slot).toContainText("Two users wait for approval");
  expect(await tops(page)).toEqual([withBanner]);

  await go("Raise another");
  await expect(slot).toContainText(/Two users wait for approval.*Raised by a click/);

  await go("Raise another");
  await go("Billing");
  await expect(slot).toHaveCount(0);
  await expect.poll(async () => page.locator("#main h1").evaluate((el) => el.getBoundingClientRect().top)).toBe(plain);
});

const SERVER = [
  { id: "server-rendered", what: "server-rendered banners", wrappers: 2 },
  { id: "server-rendered-with-app-banner", what: "server-rendered banners under the app's own", wrappers: 3 },
];
for (const { id, what, wrappers } of SERVER) {
  // The defaults, a gap, and the unitless zeros a consumer writes for "none".
  for (const tokens of [{}, { gap: "8px" }, { gap: "0" }, { gap: "8px", padding: "0" }] as { gap?: string; padding?: string }[]) {
    test(`${what} do not move when React takes over, with ${JSON.stringify(tokens)} @interaction`, async ({ page }) => {
      await record(page);
      await open(page, id);
      await page.evaluate(({ gap, padding }) => {
        const root = document.documentElement.style;
        if (gap) root.setProperty("--psi-app-shell-banner-gap", gap);
        if (padding) root.setProperty("--psi-app-shell-main-padding-block", padding);
      }, tokens);
      await settle(page);
      const positions = () =>
        page.evaluate(() =>
          [/Orders are an hour old$/, /Reports move to a new address$/, /^Orders$/].map((text) => {
            const el = [...document.querySelectorAll("#main *")].filter((e) => text.test(e.textContent?.trim() ?? "")).pop();
            return (el as Element).getBoundingClientRect().top;
          }),
        );
      const slot = page.locator("#main > div");
      await expect(slot).toHaveCount(wrappers); // each part stands in the page
      const before = await positions();
      await forget(page);

      await page.evaluate(() => window.dispatchEvent(new Event("psi-hydrate")));
      await expect(slot).toHaveCount(1); // all in the slot
      await settle(page);
      expect(await positions()).toEqual(before);
      expect(await tops(page)).toHaveLength(1);
      expect(await page.evaluate(() => (window as unknown as { shifts: number[] }).shifts)).toEqual([]);
    });
  }
}
