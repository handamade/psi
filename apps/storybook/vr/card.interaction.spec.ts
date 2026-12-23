import { test, expect } from "@playwright/test";
import type { Locator, Page } from "@playwright/test";

/** D193 — a featured card follows its own width, a card lifts only when there
 * is something in it to press, and a planned one has a dashed edge. */

const open = async (page: Page, id: string, width = 1200) => {
  await page.setViewportSize({ width, height: 900 });
  await page.goto(`/iframe.html?id=${id}&globals=theme:light`, { waitUntil: "networkidle" });
};

const card = (page: Page) => page.locator("[class*='_card_']").first();

/** Media and body, relative to the card. */
const parts = (el: Locator) =>
  el.evaluate((c) => {
    const o = c.getBoundingClientRect();
    const [m, b] = [...c.firstElementChild!.children].map((k) => k.getBoundingClientRect());
    return { card: o.width, beside: b.left >= m.right, media: m.width, body: b.width, past: Math.max(m.right, b.right) - o.right };
  });

const setWidth = (el: Locator, width: string) => el.evaluate((c, w) => { c.parentElement!.style.inlineSize = w; }, width);

test("a featured card stacks in a narrow column of a wide window @interaction", async ({ page }) => {
  await open(page, "components-card--featured-in-a-column");
  const narrow = await parts(card(page));
  expect(narrow.card).toBe(360);
  expect(narrow.beside).toBe(false);
  expect(narrow.past).toBeLessThanOrEqual(0);

  await setWidth(card(page), "900px");
  const wide = await parts(card(page));
  expect(wide.beside).toBe(true);
  expect(wide.media / wide.body).toBeCloseTo(1.6, 1);
  expect(wide.past).toBeLessThanOrEqual(0);
});

test("a featured card in a parent that fits its content keeps a width @interaction", async ({ page }) => {
  await open(page, "components-card--featured-in-a-column");
  for (const display of ["inline-flex", "inline-block"]) {
    await card(page).evaluate((c, d) => { c.parentElement!.style.cssText = `display: ${d}`; }, display);
    expect((await parts(card(page))).card, display).toBeGreaterThanOrEqual(640);
  }
  // …and takes no more than the room there is: a plain grid on a phone is as
  // wide as the least its items ask for.
  await page.setViewportSize({ width: 400, height: 900 });
  for (const css of ["display: grid", "display: inline-block", "display: inline-flex; max-inline-size: 100%", "display: flex"]) {
    await card(page).evaluate((c, css) => { c.parentElement!.style.cssText = css; }, css);
    const small = await parts(card(page));
    expect(small.card, css).toBeGreaterThan(300);
    expect(small.card, css).toBeLessThanOrEqual(400);
    expect(small.beside, css).toBe(false);
  }
});

const lift = (el: Locator) => el.evaluate((c) => new DOMMatrix(getComputedStyle(c).transform).f);

test("a card lifts under the pointer and for the keyboard, when it holds a link @interaction", async ({ page }) => {
  await open(page, "components-card--hover-lift");
  const el = card(page);
  expect(await lift(el)).toBe(0);
  await page.keyboard.press("Tab");
  await expect(el.getByRole("link")).toBeFocused();
  await expect.poll(() => lift(el)).toBe(-6);
  await el.getByRole("link").evaluate((a) => a.blur());
  await expect.poll(() => lift(el)).toBe(0);
  await el.hover();
  await expect.poll(() => lift(el)).toBe(-6);
});

test("a card inside a link lifts with it, and a busy button keeps its card up @interaction", async ({ page }) => {
  await open(page, "components-card--hover-lift");
  const el = card(page);
  const button = el.locator("button");
  await el.getByRole("link").evaluate((a) => a.outerHTML = "<button>Save</button>");
  await button.focus();
  await page.keyboard.press("Shift");
  await el.hover();
  await expect.poll(() => lift(el)).toBe(-6);
  // What Button sets while it is busy.
  await button.evaluate((b) => b.setAttribute("aria-disabled", "true"));
  await page.waitForTimeout(400);
  expect(await lift(el)).toBe(-6);

  await button.evaluate((b) => b.replaceWith("Spring release"));
  await page.mouse.move(0, 0);
  await expect.poll(() => lift(el)).toBe(0);
  await el.evaluate((c) => { const a = document.createElement("a"); a.href = "#release"; c.replaceWith(a); a.append(c); });
  await el.hover();
  await expect.poll(() => lift(el)).toBe(-6);
  await page.mouse.move(0, 0);
  await expect.poll(() => lift(el)).toBe(0);
  await page.keyboard.press("Tab");
  await expect.poll(() => lift(el)).toBe(-6);
});

test("a stacked featured card beside a taller one keeps its gap @interaction", async ({ page }) => {
  await open(page, "components-card--featured-in-a-column");
  await card(page).evaluate((c) => { c.parentElement!.style.cssText = "display: grid; grid-template-rows: 900px; inline-size: 360px"; });
  const gap = await card(page).evaluate((c) => {
    const [m, b] = [...c.firstElementChild!.children].map((k) => k.getBoundingClientRect());
    return b.top - m.bottom;
  });
  expect(gap).toBeCloseTo(16, 0);
});

test("a card with nothing to press stays still @interaction", async ({ page }) => {
  await open(page, "components-card--hover-lift");
  const el = card(page);
  await el.getByRole("link").evaluate((a) => a.replaceWith("Spring release"));
  await el.hover();
  await page.waitForTimeout(400);
  expect(await lift(el)).toBe(0);

  // A disabled button is nothing to press either.
  await el.evaluate((c) => c.lastElementChild!.insertAdjacentHTML("beforeend", "<button disabled>Open</button>"));
  await page.waitForTimeout(400);
  expect(await lift(el)).toBe(0);
  await el.locator("button").evaluate((b: HTMLButtonElement) => { b.disabled = false; });
  await expect.poll(() => lift(el)).toBe(-6);
});

test("the dashed edge shows, and moves nothing @interaction", async ({ page }) => {
  for (const theme of ["light", "dark", "acme", "ember"]) {
    await page.goto(`/iframe.html?id=components-card--edges&globals=theme:${theme}`, { waitUntil: "networkidle" });
    const [solid, dashed] = await page.locator("[class*='_card_']").evaluateAll((all) =>
      all.map((c) => {
        const css = getComputedStyle(c);
        const probe = document.createElement("i");
        c.append(probe);
        probe.style.color = "var(--psi-border-control)";
        const control = getComputedStyle(probe).color;
        probe.remove();
        return { style: css.borderTopStyle, width: css.borderTopWidth, height: c.getBoundingClientRect().height, isControl: css.borderTopColor === control };
      }),
    );
    expect(solid).toMatchObject({ style: "solid", isControl: false });
    // The colour of a control's edge: 3:1 on the page, by the token build.
    expect(dashed).toMatchObject({ style: "dashed", isControl: true, width: solid.width, height: solid.height });
  }
});
