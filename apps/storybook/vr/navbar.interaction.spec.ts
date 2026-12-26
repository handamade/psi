import { test, expect } from "@playwright/test";
import type { Page } from "@playwright/test";

/** D189 — a NavBar in a window under 320px. A brand and two 32px buttons need
 * 237px at the 24px gap, so below that they ran past the edge. From 320px up
 * the bar is what it was. jsdom lays nothing out, so this measures it. */
const measure = async (page: Page, width: number, buttons = 2, box?: number) => {
  await page.setViewportSize({ width, height: 400 });
  await page.goto("/iframe.html?id=components-navbar--no-links&globals=theme:light", { waitUntil: "networkidle" });
  return page.locator("header").evaluate(async (header, { count, box }) => {
    // Out of the padding Storybook puts around a story, so the bar is as wide
    // as the window.
    document.body.style.cssText = "padding:0;margin:0";
    document.body.prepend(header);
    // Or as wide as a box in the window (D207).
    if (box !== undefined) {
      const pane = document.createElement("div");
      pane.style.width = `${box}px`;
      header.replaceWith(pane);
      pane.append(header);
    }
    const inner = header.firstElementChild!;
    const actions = inner.lastElementChild!;
    // The story's one text button, replaced by square 32px ones.
    actions.replaceChildren(
      ...Array.from({ length: count }, () => {
        const b = document.createElement("button");
        b.style.cssText = "inline-size:32px;block-size:32px;padding:0;border:0;flex:none";
        return b;
      }),
    );
    // An observer answers in the first frame, and the bar changes in the next.
    for (let i = 0; i < 4; i++) await new Promise(requestAnimationFrame);
    const bar = header.getBoundingClientRect();
    const boxes = [...actions.children].map((b) => b.getBoundingClientRect());
    const pad = parseFloat(getComputedStyle(inner).paddingInlineEnd);
    return {
      width: bar.width,
      gap: getComputedStyle(inner).columnGap,
      height: inner.getBoundingClientRect().height,
      rows: new Set(boxes.map((b) => b.top)).size,
      past: Math.max(...boxes.map((b) => b.right)) - (bar.right - pad),
      above: Math.min(...boxes.map((b) => b.top)) - bar.top,
      below: bar.bottom - Math.max(...boxes.map((b) => b.bottom)),
    };
  }, { count: buttons, box });
};

test("from 320px up the bar is one row at its own height @interaction", async ({ page }) => {
  // Six buttons do not fit at 320: they still do not wrap there.
  for (const [width, buttons] of [[320, 2], [321, 2], [800, 2], [320, 6]]) {
    const m = await measure(page, width, buttons);
    expect(m.width).toBe(width);
    expect(m.gap, `${width}`).toBe("24px");
    expect(m.height, `${width}`).toBe(64);
    expect(m.rows, `${width}`).toBe(1);
  }
});

test("under 320px the gap shrinks, and the actions wrap and stay inside the bar @interaction", async ({ page }) => {
  const near = await measure(page, 319);
  expect([near.gap, near.height, near.rows]).toEqual(["8px", 64, 1]);
  for (const width of [220, 160, 120]) {
    const m = await measure(page, width);
    expect(m.past, `${width}: past the padding`).toBeLessThanOrEqual(0);
    expect(m.above, `${width}: above`).toBeGreaterThanOrEqual(0);
    expect(m.below, `${width}: below`).toBeGreaterThanOrEqual(0);
  }
  expect((await measure(page, 120)).rows).toBe(2);
});

test("a bar under 320px wide in a wide window does the same, and one of 320px does not (D207) @interaction", async ({ page }) => {
  // 96px: the least that holds the brand and one button (D213; 144px beside a wide window's gutters).
  for (const width of [220, 160, 96]) {
    const m = await measure(page, 1000, 2, width);
    expect(m.width).toBe(width);
    expect(m.past, `${width}: past the padding`).toBeLessThanOrEqual(0);
    expect(m.above, `${width}: above`).toBeGreaterThanOrEqual(0);
    expect(m.below, `${width}: below`).toBeGreaterThanOrEqual(0);
  }
  expect((await measure(page, 1000, 2, 96)).rows).toBe(2);
  const whole = await measure(page, 1000, 6, 320);
  expect([whole.gap, whole.height, whole.rows]).toEqual(["24px", 64, 1]);
});

test("a bar that crosses 320px in a wide window raises no ResizeObserver error (D207) @interaction", async ({ page }) => {
  await measure(page, 1000, 4, 330);
  const errors = await page.evaluate(async () => {
    const seen: string[] = [];
    addEventListener("error", (e) => seen.push(e.message));
    const pane = document.querySelector("header")!.parentElement!;
    for (const width of [200, 330, 200]) {
      pane.style.width = `${width}px`;
      for (let i = 0; i < 4; i++) await new Promise(requestAnimationFrame);
    }
    return seen;
  });
  expect(errors).toEqual([]);
  expect(await page.locator("header").getAttribute("data-psi-small")).not.toBeNull();
});

const open = (page: Page, id: string) =>
  page.goto(`/iframe.html?id=components-${id}&globals=theme:light`, { waitUntil: "networkidle" });

test("a narrow bar's sides are 16px, and a brand column keeps its own (D213) @interaction", async ({ page }) => {
  const sides = (width: number, cls = "") =>
    page.locator("header").first().evaluate(async (bar, { width, cls }) => {
      bar.style.width = `${width}px`;
      const inner = bar.firstElementChild as HTMLElement;
      if (cls) inner.className = inner.className.replace("psi-container", cls);
      for (let i = 0; i < 4; i++) await new Promise(requestAnimationFrame);
      const css = getComputedStyle(inner);
      return [css.paddingLeft, css.paddingRight];
    }, { width, cls });
  for (const id of ["navbar--no-links", "navbar--fluid"]) {
    await open(page, id);
    expect(await sides(319), id).toEqual(["16px", "16px"]);
    expect(await sides(320), id).toEqual(["40px", "40px"]);
  }
  await open(page, "appshell--brand-aligned");
  expect(await sides(319)).toEqual(["40px", "40px"]);
});

for (const dir of ["ltr", "rtl"]) {
  test(`centred links stand on the bar's axis and never lie over the brand or the actions, in ${dir} (D213) @interaction`, async ({ page }) => {
    await page.setViewportSize({ width: 1000, height: 800 });
    await open(page, "navbar--links-centred");
    await page.evaluate((d) => (document.documentElement.dir = d), dir);
    const read = () =>
      page.locator("header").evaluateAll((bars) =>
        bars.map((bar) => {
          const box = bar.getBoundingClientRect();
          const parts = [...bar.firstElementChild!.children].map((el) => el.getBoundingClientRect());
          const links = bar.querySelector("nav")!.getBoundingClientRect();
          const sorted = parts.sort((a, b) => a.left - b.left);
          return {
            off: Math.abs((links.left + links.right) / 2 - (box.left + box.right) / 2),
            gap: Math.min(...sorted.slice(1).map((r, i) => r.left - sorted[i]!.right)),
            inside: sorted[0]!.left >= box.left && sorted.at(-1)!.right <= box.right,
          };
        }),
      );
    const bars = await read();
    expect(bars).toHaveLength(4);
    for (const bar of bars.slice(0, 3)) expect(bar.off).toBeLessThanOrEqual(1);
    // The brand needs more than its half: the links moved, by no more than that.
    expect(bars[3]!.off).toBeGreaterThan(8);
    for (const bar of bars) {
      // Firefox places in 60ths of a pixel.
      expect(bar.gap).toBeGreaterThan(23.95);
      expect(bar.inside).toBe(true);
    }
    // A narrow bar in this wide window: the brand wraps and the bar holds everything.
    await page.locator("header").nth(1).evaluate((bar) => { bar.style.width = "480px"; });
    await expect(page.locator("header").nth(1)).toHaveAttribute("data-psi-narrow");
    const small = (await read())[1]!;
    expect(small.inside).toBe(true);
    expect(small.gap).toBeGreaterThanOrEqual(0);
    // A phone: whatever wraps, nothing overlaps.
    await page.setViewportSize({ width: 375, height: 800 });
    for (const bar of await read()) expect(bar.gap).toBeGreaterThanOrEqual(0);
  });
}

/** What the bar paints, once its transition has run. */
const surface = (page: Page) =>
  page.locator("header").first().evaluate(async (bar) => {
    await new Promise(requestAnimationFrame);
    await Promise.all(bar.getAnimations().map((a) => a.finished));
    const css = getComputedStyle(bar);
    return {
      shown: css.backgroundColor !== "rgba(0, 0, 0, 0)" && css.borderBottomColor !== "rgba(0, 0, 0, 0)",
      clear: css.backgroundColor === "rgba(0, 0, 0, 0)" && css.borderBottomColor === "rgba(0, 0, 0, 0)" && css.backdropFilter === "none",
      height: bar.getBoundingClientRect().height,
    };
  });

test("the surface shows once the page has scrolled, and the bar keeps its height (D213) @interaction", async ({ page }) => {
  await open(page, "navbar--surface-on-scroll");
  const top = await surface(page);
  expect(top.clear).toBe(true);
  await page.evaluate(() => window.scrollTo(0, 40));
  await expect(page.locator("header[data-psi-scrolled]")).toBeVisible();
  expect(await surface(page)).toEqual({ shown: true, clear: false, height: top.height });
  await page.evaluate(() => window.scrollTo(0, 0));
  await expect(page.locator("header[data-psi-scrolled]")).toHaveCount(0);
  expect((await surface(page)).clear).toBe(true);
});

test("in an AppShell the surface follows main (D213) @interaction", async ({ page }) => {
  await open(page, "appshell--hidden-text-below-the-fold");
  expect((await surface(page)).clear).toBe(true);
  await page.locator("#sidebar").evaluate((el) => { el.scrollTop = 100; });
  await page.evaluate(() => new Promise(requestAnimationFrame));
  expect((await surface(page)).clear).toBe(true);
  await page.locator("#main").evaluate((el) => { el.scrollTop = 100; });
  await expect(page.locator("header[data-psi-scrolled]")).toBeVisible();
  expect((await surface(page)).shown).toBe(true);
});

test("hideLinksBelow leaves the links out under its width and keeps the actions at the end (D225) @interaction", async ({ page }) => {
  await open(page, "navbar--links-hidden");
  for (const [width, shown] of [[960, [true, true, true]], [959, [true, false, false]], [560, [true, false, false]], [559, [false, false, false]]] as const) {
    await page.setViewportSize({ width, height: 800 });
    const bars = await page.locator("header").evaluateAll((all) =>
      all.map((bar) => {
        const inner = bar.firstElementChild!;
        const edge = inner.getBoundingClientRect().right - parseFloat(getComputedStyle(inner).paddingRight);
        return {
          links: bar.querySelector("nav")!.getClientRects().length > 0,
          off: Math.abs(edge - inner.lastElementChild!.getBoundingClientRect().right),
        };
      }));
    expect(bars.map((b) => b.links), `${width}`).toEqual(shown);
    for (const { off } of bars) expect(off, `${width}: the actions' end`).toBeLessThanOrEqual(1);
  }
  // On paper, which is narrow and has no menu to open, they stay.
  await page.emulateMedia({ media: "print" });
  await expect(page.locator("header nav:visible")).toHaveCount(3);
});

test("links left out are out of the tab order and the accessibility tree, and a menu holds them (D225) @interaction", async ({ page }) => {
  await page.setViewportSize({ width: 800, height: 800 });
  await open(page, "navbar--links-in-a-menu");
  const button = page.getByRole("button", { name: "Sections" });
  await expect(page.getByRole("navigation")).toHaveCount(0);
  await page.getByRole("button", { name: "Theme" }).focus();
  await page.keyboard.press("Shift+Tab");
  await expect(button).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("menuitem", { name: "Work" })).toHaveAttribute("aria-current", "page");
  await page.keyboard.press("Escape");
  await page.setViewportSize({ width: 1000, height: 800 });
  await expect(page.getByRole("navigation", { name: "Main" })).toBeVisible();
  await expect(button).toBeHidden();
});

test("the current link has the text's full colour and a line, and nothing moves (D225) @interaction", async ({ page }) => {
  for (const theme of ["light", "dark", "acme", "ember"]) {
    await page.goto(`/iframe.html?id=components-navbar--current-section&globals=theme:${theme}`, { waitUntil: "networkidle" });
    const read = () =>
      page.locator("header nav a").evaluateAll((links) =>
        links.map((a) => {
          const css = getComputedStyle(a);
          const box = a.getBoundingClientRect();
          return { color: css.color, line: css.textDecorationLine, thick: css.textDecorationThickness, box: [box.x, box.y, box.width, box.height] };
        }));
    await page.addStyleTag({ content: "* { transition: none !important; }" });
    const [current, other] = await read();
    expect([current!.line, current!.thick, other!.line], theme).toEqual(["underline", "2px", "none"]);
    expect(current!.color, theme).not.toBe(other!.color);
    // "false" is not current, and "true" is. The mark moves no link.
    const first = page.locator("header nav a").first();
    await first.evaluate((a) => a.setAttribute("aria-current", "false"));
    const off = (await read())[0]!;
    expect(off, theme).toEqual({ ...other, box: current!.box });
    await first.evaluate((a) => a.setAttribute("aria-current", "true"));
    expect((await read())[0], theme).toEqual(current);
    // In a menu that hangs from the slot a link keeps the menu's look.
    const inMenu = await first.evaluate((a) => {
      const menu = document.createElement("div");
      menu.popover = "auto";
      a.replaceWith(menu);
      menu.append(a);
      menu.showPopover();
      return getComputedStyle(a).textDecorationLine;
    });
    expect(inMenu, theme).toBe("none");
  }
});
