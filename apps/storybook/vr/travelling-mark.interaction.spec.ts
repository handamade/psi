import { test, expect } from "@playwright/test";
import type { Page } from "@playwright/test";
import { NO_FORCED_COLOURS, notIn } from "./engines.js";

/** D230: in Tabs, SegmentedControl and NavBar the mark of the chosen item travels to a
 * new choice. At rest each item draws its own, as before. */

test.describe.configure({ mode: "parallel" });

const TABS = "components-tabs--horizontal";
const MANY = "components-tabs--overflowing";
const VERTICAL = "components-tabs--vertical";
const FILES = "components-tabs--open-files";
const PICKER = "components-segmentedcontrol--theme-picker";
const CARD = "components-segmentedcontrol--in-a-pressable-card";
const NAV = "components-navbar--changing-section";

const MARK = '[aria-hidden="true"][class*="mark"]';

async function open(page: Page, id: string, { theme = "light", dir = "ltr" } = {}) {
  await page.goto(`/iframe.html?id=${id}&globals=theme:${theme}`, { waitUntil: "networkidle" });
  if (dir === "rtl") await page.evaluate(() => (document.documentElement.dir = "rtl"));
  await calm(page);
}

/** Two frames and what moves in them: what changes sooner after a page opens is not a choice. */
const calm = (page: Page) =>
  page.evaluate(async () => {
    for (let i = 0; i < 4; i++) await new Promise(requestAnimationFrame);
    await Promise.allSettled(document.getAnimations().map((a) => a.finished));
    await new Promise(requestAnimationFrame);
  });

/** Presses `selector` and holds the mark where it starts. */
const choose = (page: Page, selector: string, nth = 0) =>
  page.evaluate(
    async ([selector, nth, MARK]) => {
      document.querySelectorAll<HTMLElement>(selector)[nth]!.click();
      await new Promise((done) => setTimeout(done));
      for (const mark of document.querySelectorAll(MARK))
        for (const move of mark.getAnimations({ subtree: true })) if (!("transitionProperty" in move)) move.pause();
    },
    [selector, nth, MARK] as const,
  );

const hold = (page: Page, time: number) =>
  page.evaluate(
    ([time, MARK]) => {
      for (const mark of document.querySelectorAll(MARK)) for (const move of mark.getAnimations({ subtree: true })) move.currentTime = time;
    },
    [time, MARK] as const,
  );

const letGo = async (page: Page) => {
  await page.evaluate((MARK) => {
    for (const mark of document.querySelectorAll(MARK)) for (const move of mark.getAnimations({ subtree: true })) move.play();
  }, MARK);
  await expect(page.locator(MARK)).toHaveCount(0);
};

/** The last moment before the mark has arrived, when it would go. */
const LAST = 349.9;

/** Where a line is along its row at every 10ms of its way. */
const wayOf = (page: Page, axis: "x" | "y" = "x") =>
  page.evaluate(
    ([axis, MARK, LAST]) => {
      const mark = document.querySelector(MARK)!;
      const [move] = mark.getAnimations();
      return Array.from({ length: 36 }, (_, i) => {
        move!.currentTime = Math.min(i * 10, LAST);
        const box = mark.getBoundingClientRect();
        return axis === "x" ? { start: box.left, end: box.right, across: box.height } : { start: box.top, end: box.bottom, across: box.width };
      });
    },
    [axis, MARK, LAST] as const,
  );

const boxOf = (page: Page, selector: string, nth = 0) =>
  page.locator(selector).nth(nth).evaluate((el) => {
    const { left, right, top, bottom } = el.getBoundingClientRect();
    return { left, right, top, bottom };
  });

const close = (a: number, b: number, by = 0.6) => expect(Math.abs(a - b), `${a} is not ${b}`).toBeLessThanOrEqual(by);

for (const dir of ["ltr", "rtl"]) {
  test(`the line of a tab goes from the old one to the new one, ${dir} @interaction`, async ({ page }) => {
    await open(page, TABS, { dir });
    await expect(page.locator(MARK)).toHaveCount(0);
    const from = await boxOf(page, '[data-value="all"]');
    const to = await boxOf(page, '[data-value="uncategorised"]');
    await choose(page, '[data-value="uncategorised"]');
    const way = await wayOf(page);
    close(way[0]!.start, from.left);
    close(way[0]!.end, from.right);
    close(way.at(-1)!.start, to.left);
    close(way.at(-1)!.end, to.right);
    for (const { across } of way) expect(across).toBeCloseTo(2, 1);
    // It passes its place a little, as there is a tab after this one.
    const past = dir === "ltr" ? Math.max(...way.map((w) => w.start)) - to.left : to.right - Math.min(...way.map((w) => w.end));
    expect(past).toBeGreaterThan(0.5);
    expect(past).toBeLessThan(6);
    await letGo(page);
    await expect(page.locator("[data-psi-mark]")).toHaveCount(0);
  });
}

test("a vertical list's line goes down, beside the tabs @interaction", async ({ page }) => {
  await open(page, VERTICAL);
  const from = await boxOf(page, '[data-value="all"]');
  const to = await boxOf(page, '[data-value="this-month"]');
  await choose(page, '[data-value="this-month"]');
  const way = await wayOf(page, "y");
  close(way[0]!.start, from.top);
  close(way.at(-1)!.end, to.bottom);
  for (const { across, end } of way) {
    expect(across).toBeCloseTo(2, 1);
    expect(end).toBeLessThanOrEqual(to.bottom + 0.6);
  }
  await letGo(page);
});

test("in a list that scrolls the line scrolls with the tabs, and nothing gets longer @interaction", async ({ page }) => {
  await open(page, MANY);
  const list = page.getByRole("tablist").first();
  const length = await list.evaluate((el) => el.scrollWidth);
  await choose(page, '[data-value="refunds"]');
  const to = await boxOf(page, '[data-value="refunds"]');
  const way = await wayOf(page);
  close(way.at(-1)!.end, to.right);
  for (let t = 0; t < 350; t += 10) {
    await hold(page, t);
    expect(await list.evaluate((el) => el.scrollWidth)).toBe(length);
  }
  // Scrolled halfway, it moves along with them.
  await hold(page, LAST);
  await list.evaluate((el) => (el.scrollLeft -= 50));
  const moved = await boxOf(page, '[data-value="refunds"]');
  close((await boxOf(page, MARK)).right, moved.right);
  await letGo(page);
});

test("the line under a link goes to the new one, at the same height @interaction", async ({ page }) => {
  await open(page, NAV);
  await choose(page, 'a[href="#contact"]');
  const way = await wayOf(page);
  const from = await boxOf(page, 'a[href="#work"]');
  const to = await boxOf(page, 'a[href="#contact"]');
  close(way[0]!.start, from.left);
  close(way[0]!.end, from.right);
  close(way.at(-1)!.start, to.left);
  close(way.at(-1)!.end, to.right);
  await letGo(page);
  await expect(page.locator('a[href="#contact"]')).toHaveCSS("text-decoration-line", "underline");
});

/** What the clip of the pill leaves of the track. */
const pillAt = (page: Page, time: number) =>
  page.evaluate(
    ([time, MARK]) => {
      const ring = document.querySelector<HTMLElement>(MARK)!;
      const face = ring.firstElementChild as HTMLElement;
      for (const move of ring.getAnimations({ subtree: true })) move.currentTime = time;
      const track = ring.getBoundingClientRect();
      const read = (el: HTMLElement) => {
        const [sides, round] = getComputedStyle(el).clipPath.replace(/^inset\(|\)$/g, "").split(" round ");
        const px = sides!.split(" ").map(Number.parseFloat);
        const [top, right = top, bottom = top, left = right] = px;
        return { left: track.left + left!, right: track.right - right!, top: track.top + top!, bottom: track.bottom - bottom!, round: Number.parseFloat(round!) };
      };
      return { ring: read(ring), face: read(face) };
    },
    [time, MARK] as const,
  );

test("the pill goes to the new segment with round ends and a ring of one width @interaction", async ({ page }) => {
  await open(page, PICKER);
  const from = await boxOf(page, '[data-value="acme"]');
  const to = await boxOf(page, '[data-value="light"]');
  await choose(page, '[data-value="light"]');
  const places = [];
  for (let t = 0; t < 350; t += 20) places.push(await pillAt(page, t));
  places.push(await pillAt(page, LAST));
  close(places[0]!.ring.left, from.left);
  close(places[0]!.ring.right, from.right);
  close(places.at(-1)!.ring.left, to.left);
  close(places.at(-1)!.ring.right, to.right);
  for (const { ring, face } of places) {
    close(ring.top, to.top, 0.1);
    close(ring.bottom, to.bottom, 0.1);
    expect(ring.round).toBeCloseTo((to.bottom - to.top) / 2, 1);
    expect(face.round).toBeCloseTo(ring.round - 1, 1);
    expect(face.left - ring.left).toBeCloseTo(1, 1);
    expect(ring.right - face.right).toBeCloseTo(1, 1);
    // In the track all the way: at the first segment it gets narrower and does not leave.
    expect(ring.left).toBeGreaterThanOrEqual(to.left - 0.6);
  }
  await letGo(page);
});

test("the pill's picture is no control: not found by role, not focusable, without ids @interaction", async ({ page }) => {
  await open(page, PICKER);
  await choose(page, '[data-value="light"]');
  await expect(page.getByRole("radio")).toHaveCount(4);
  const inside = await page.locator(MARK).evaluate((el) => ({
    inert: (el as HTMLElement).inert,
    named: el.querySelectorAll("[id], [role], [data-psi-segment], [aria-checked]").length,
    pressed: document.elementFromPoint(el.getBoundingClientRect().left + 20, el.getBoundingClientRect().top + 10)?.closest('[aria-hidden="true"]') === null,
  }));
  expect(inside).toEqual({ inert: true, named: 0, pressed: true });
});

test("on a pill of a strong colour each letter has the colour for its ground, and a clear track has no movement @interaction", async ({ page }) => {
  await open(page, PICKER);
  const track = page.locator('[role="radiogroup"]');
  await track.evaluate((el) => {
    el.style.setProperty("--psi-segmented-selected-bg", "rgb(0, 60, 200)");
    el.style.setProperty("--psi-segmented-selected-fg", "rgb(255, 255, 255)");
  });
  await calm(page);
  await choose(page, '[data-value="light"]');
  const colours = await track.evaluate((el) => {
    const read = (selector: string) => [...new Set(Array.from(el.querySelectorAll(selector), (one) => getComputedStyle(one).color))];
    return { onThePill: read('[aria-hidden="true"] [class*="copy"]'), onTheTrack: read("[data-psi-segment]") };
  });
  expect(colours.onThePill).toEqual(["rgb(255, 255, 255)"]);
  expect(colours.onTheTrack).toHaveLength(1);
  expect(colours.onTheTrack).not.toContain("rgb(255, 255, 255)");
  await letGo(page);

  await track.evaluate((el) => el.style.setProperty("--psi-segmented-bg", "transparent"));
  await choose(page, '[data-value="ember"]');
  await expect(page.locator(MARK)).toHaveCount(0);
});

test("a new choice halfway leaves from where the mark is @interaction", async ({ page }) => {
  await open(page, TABS);
  await choose(page, '[data-value="this-month"]');
  await hold(page, 60);
  const there = await boxOf(page, MARK);
  await choose(page, '[data-value="all"]');
  await expect(page.locator(MARK)).toHaveCount(1);
  const [first] = await wayOf(page);
  close(first!.start, there.left, 1);
  close(first!.end, there.right, 1);
  await letGo(page);

  await open(page, PICKER);
  await choose(page, '[data-value="light"]');
  const before = (await pillAt(page, 60)).ring;
  await choose(page, '[data-value="ember"]');
  const after = (await pillAt(page, 0)).ring;
  close(after.left, before.left, 1);
  close(after.right, before.right, 1);
  await letGo(page);
});

test("keys, focus and the panel do not wait for it @interaction", async ({ page }) => {
  await open(page, TABS);
  await page.locator('[data-value="all"]').focus();
  const seen = await page.evaluate(async () => {
    const press = (key: string) => document.activeElement!.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }));
    press("ArrowRight");
    await new Promise((done) => setTimeout(done));
    press("ArrowRight");
    await new Promise((done) => setTimeout(done));
    const chosen = document.querySelector('[role="tab"][aria-selected="true"]')!;
    return {
      focused: document.activeElement === chosen,
      value: chosen.getAttribute("data-value"),
      panel: document.querySelector('[role="tabpanel"]:not([hidden])')!.textContent,
      moving: document.querySelectorAll('[role="tablist"] > [aria-hidden="true"]').length,
    };
  });
  expect(seen).toEqual({ focused: true, value: "this-month", panel: "This month — 40 transactions.", moving: 1 });
});

test("the focus ring shows on the pill while it is on its way @interaction", async ({ page }) => {
  await open(page, PICKER);
  // Slow enough to be on its way still, on any computer.
  await page.evaluate(() => document.documentElement.style.setProperty("--psi-motion-settle-duration", "20s"));
  await page.locator('[data-value="acme"]').focus();
  await page.keyboard.press("ArrowRight");
  const ring = await page.evaluate((MARK) => {
    const copies = document.querySelectorAll<HTMLElement>(`${MARK} [class*="copy"]`);
    return Array.from(copies, (copy) => getComputedStyle(copy).outlineStyle);
  }, MARK);
  expect(ring).toEqual(["none", "none", "none", "solid"]);
  await expect(page.locator('[data-value="ember"]')).toBeFocused();
});

test("only a new choice moves it: not the first picture, a resize, a theme, a density or new fonts @interaction", async ({ page }) => {
  await page.addInitScript(() => {
    (window as unknown as { marks: number }).marks = 0;
    new MutationObserver((records) => {
      for (const { addedNodes } of records)
        for (const node of addedNodes)
          if (node instanceof Element && node.matches('[aria-hidden="true"][class*="mark"]')) (window as unknown as { marks: number }).marks++;
    }).observe(document, { childList: true, subtree: true });
  });
  const marks = () => page.evaluate(() => (window as unknown as { marks: number }).marks);
  for (const id of [TABS, PICKER, NAV]) {
    await open(page, id);
    await page.setViewportSize({ width: 500, height: 600 });
    await page.evaluate(async () => {
      const root = document.documentElement;
      root.dataset.psiDensity = "compact";
      root.dataset.psiTheme = "ember";
      root.style.setProperty("--psi-font-sans", "Georgia, serif");
      await new Promise(requestAnimationFrame);
    });
    await calm(page);
    expect(await marks()).toBe(0);
    await page.setViewportSize({ width: 1000, height: 800 });
  }
  await page.locator('a[href="#about"]').click();
  await expect.poll(marks).toBe(1);
});

test("a choice that an app restores as the page opens does not travel @interaction", async ({ page }) => {
  await page.addInitScript(() => {
    const seen = window as unknown as { marks: number; pressed: boolean };
    seen.marks = 0;
    new MutationObserver((records) => {
      for (const { addedNodes } of records)
        for (const node of addedNodes) if (node instanceof Element && node.matches('[aria-hidden="true"][class*="mark"]')) seen.marks++;
      const other = document.querySelector<HTMLElement>('[data-psi-tab][data-value="this-month"]');
      if (!other || seen.pressed) return;
      seen.pressed = true;
      other.click();
    }).observe(document, { childList: true, subtree: true });
  });
  await open(page, TABS);
  await expect(page.locator('[data-value="this-month"]')).toHaveAttribute("aria-selected", "true");
  expect(await page.evaluate(() => (window as unknown as { marks: number }).marks)).toBe(0);
});

test("a neighbour or a label that changes on the way ends it @interaction", async ({ page }) => {
  // None of the links gets another size, only another place.
  await open(page, NAV);
  await choose(page, 'a[href="#contact"]');
  await expect(page.locator(MARK)).toHaveCount(1);
  await page.locator("header button").evaluate((el) => (el.textContent = "A much longer name"));
  await expect(page.locator(MARK)).toHaveCount(0);
  await calm(page);

  // In the same frame as the choice, before anything was drawn.
  await open(page, TABS);
  await page.evaluate(async () => {
    document.querySelector<HTMLElement>('[data-value="this-month"]')!.click();
    await Promise.resolve();
    document.querySelector("[data-psi-tab]")!.append(" and a longer label");
  });
  await expect(page.locator("[data-psi-mark]")).toHaveCount(0);
});

test("in a popup that is still opening it travels as well @interaction", async ({ page }) => {
  await open(page, PICKER);
  await page.evaluate(() => document.body.animate([{ scale: "0.9" }, { scale: "1" }], { duration: 150, fill: "both" }));
  await choose(page, '[data-value="light"]');
  await page.waitForTimeout(250);
  await expect(page.locator(MARK)).toHaveCount(1);
  await letGo(page);
});

test("an app's own font for buttons is on the pill's picture too @interaction", async ({ page }) => {
  await open(page, PICKER);
  await page.addStyleTag({ content: "body { font-family: Georgia; text-indent: 20px } button { font-family: inherit; font-size: 100%; line-height: 1.15 }" });
  await calm(page);
  await choose(page, '[data-value="light"]');
  const [own, copy] = await page.evaluate((MARK) => {
    const look = (el: Element) => {
      const { fontFamily, fontSize, lineHeight, textIndent } = getComputedStyle(el);
      const { left, width } = el.firstElementChild!.getBoundingClientRect();
      return { fontFamily, fontSize, lineHeight, textIndent, left, width };
    };
    return [document.querySelector("[data-psi-segment]")!, document.querySelector(`${MARK} [class*="copy"]`)!].map(look);
  }, MARK);
  expect(own!.fontFamily).toContain("Georgia");
  expect(copy).toEqual(own);
});

test("stopped by an app, the mark is at its new place @interaction", async ({ page }) => {
  await open(page, TABS);
  await choose(page, '[data-value="this-month"]');
  await page.evaluate(() => document.getAnimations().forEach((move) => move.cancel()));
  await expect(page.locator(MARK)).toHaveCount(0);
  await expect(page.locator("[data-psi-mark]")).toHaveCount(0);
});

test("the pill's picture holds no button, and is on the colour the track has @interaction", async ({ page }) => {
  await open(page, PICKER);
  const track = page.locator('[role="radiogroup"]');
  expect(await track.evaluate((el) => getComputedStyle(el).position)).toBe("static");
  await track.evaluate((el) => (el.style.background = "rgb(250, 240, 160)"));
  await choose(page, '[data-value="light"]');
  const ground = (el: Element) => getComputedStyle(el).backgroundColor;
  expect(await page.locator(MARK).evaluate(ground)).toBe("rgb(250, 240, 160)");
  await expect(page.locator(MARK).locator("button, input, a, [role]")).toHaveCount(0);
  await letGo(page);

  // A theme picker: the theme comes with the choice itself.
  await track.evaluate((el) => (el.style.background = ""));
  const before = await track.evaluate(ground);
  await choose(page, '[data-value="acme"]');
  await page.evaluate(() => (document.documentElement.dataset.psiTheme = "ember"));
  const now = await track.evaluate(ground);
  expect(now).not.toBe(before);
  expect(await page.locator(MARK).evaluate(ground)).toBe(now);
});

test("resized on its way, the mark is at its new place at once @interaction", async ({ page }) => {
  await open(page, PICKER);
  await choose(page, '[data-value="light"]');
  await hold(page, 60);
  await expect(page.locator(MARK)).toHaveCount(1);
  await page.locator('[role="radiogroup"]').evaluate((el) => (el.style.width = "200px"));
  await expect(page.locator(MARK)).toHaveCount(0);
  await expect(page.locator("[data-psi-mark]")).toHaveCount(0);
});

test("tabs that come, go and get another name @interaction", async ({ page }) => {
  await open(page, FILES);
  const press = async (name: string) => {
    await page.getByRole("button", { name }).evaluate(async (el) => {
      (el as HTMLElement).click();
      await new Promise((done) => setTimeout(done));
    });
    return page.locator(MARK).count();
  };
  // Another name is no other choice.
  expect(await press("Rename the file")).toBe(0);
  await expect(page.getByRole("tab", { name: "Budget, final", selected: true })).toBeVisible();
  // The old one is there: it travels.
  expect(await press("Add a file")).toBe(1);
  await expect(page.locator(MARK)).toHaveCount(0);
  // The old one is gone: nothing to travel from.
  expect(await press("Close the file")).toBe(0);
  await expect(page.getByRole("tab", { name: "Year plan", selected: true })).toBeVisible();
});

test("a tab that goes while the mark is on its way ends it @interaction", async ({ page }) => {
  await open(page, FILES);
  await choose(page, '[data-value="Year plan"]');
  await expect(page.locator(MARK)).toHaveCount(1);
  await page.locator('[data-value="Invoices"]').evaluate((el) => el.remove());
  await expect(page.locator(MARK)).toHaveCount(0);
});

test("changed while hidden, it is simply there when shown @interaction", async ({ page }) => {
  await open(page, PICKER);
  const track = page.locator('[role="radiogroup"]');
  await track.evaluate((el) => ((el.parentElement as HTMLElement).style.display = "none"));
  await choose(page, '[data-value="light"]');
  await expect(page.locator(MARK)).toHaveCount(0);
  await track.evaluate((el) => ((el.parentElement as HTMLElement).style.display = ""));
  await calm(page);
  await expect(page.locator(MARK)).toHaveCount(0);
  await expect(page.locator('[data-value="light"]')).toHaveAttribute("aria-checked", "true");
});

test("in a scaled box the mark keeps to the items @interaction", async ({ page }) => {
  await open(page, TABS);
  await page.locator("#storybook-root").evaluate((el) => (el.style.cssText = "transform: scale(0.5); transform-origin: 0 0"));
  const from = await boxOf(page, '[data-value="all"]');
  const to = await boxOf(page, '[data-value="uncategorised"]');
  await choose(page, '[data-value="uncategorised"]');
  const way = await wayOf(page);
  close(way[0]!.start, from.left);
  close(way.at(-1)!.end, to.right);
});

test("with less motion the mark is at its new place at once @interaction", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  for (const [id, item] of [[TABS, '[data-value="this-month"]'], [PICKER, '[data-value="light"]'], [NAV, 'a[href="#contact"]']] as const) {
    await open(page, id);
    await choose(page, item);
    await expect(page.locator(MARK)).toHaveCount(0);
    await expect(page.locator("[data-psi-mark]")).toHaveCount(0);
  }
});

test("in forced colours the chosen item is marked at once @interaction", async ({ page }) => {
  notIn(["webkit"], NO_FORCED_COLOURS);
  await page.emulateMedia({ forcedColors: "active" });
  await open(page, PICKER);
  await choose(page, '[data-value="light"]');
  await expect(page.locator(MARK)).toHaveCount(0);
  const ground = (value: string) => page.locator(`[data-value="${value}"]`).evaluate((el) => getComputedStyle(el).backgroundColor);
  await expect.poll(async () => (await ground("light")) !== (await ground("dark"))).toBe(true);
});

test("printed on its way, the chosen item has its own mark @interaction", async ({ page }) => {
  await open(page, TABS);
  await choose(page, '[data-value="this-month"]');
  await hold(page, 60);
  await page.emulateMedia({ media: "print" });
  await expect(page.locator(MARK)).toBeHidden();
  expect(await page.locator('[data-value="this-month"]').evaluate((el) => getComputedStyle(el, "::after").visibility)).toBe("visible");
});

for (const theme of ["light", "ember"]) {
  for (const [name, id, item] of [
    ["Tabs", TABS, '[data-value="uncategorised"]'],
    ["a vertical Tabs", VERTICAL, '[data-value="this-month"]'],
    ["SegmentedControl", PICKER, '[data-value="light"]'],
    ["SegmentedControl with counts, narrow", "components-segmentedcontrol--with-counts", '[aria-label="Status, narrow"] [data-value="blocked"]'],
    ["SegmentedControl in a pressable card", CARD, '[data-value="month"]'],
    ["NavBar", NAV, 'a[href="#contact"]'],
  ] as const) {
    test(`${name} lands on the picture it has at rest, ${theme} @interaction`, async ({ page }) => {
      await open(page, id, { theme });
      await choose(page, item);
      await page.waitForTimeout(250); // the labels' own colours
      await hold(page, LAST);
      const clip = { x: 0, y: 0, width: 700, height: 240 };
      const shot = async () => (await page.screenshot({ clip })).toString("base64");
      const moving = await shot();
      // The ends of a link's line, 2px high, can be a column off: under it the last thousandth
      // of a pixel is still to come here. Three columns are not.
      const by = name === "NavBar" ? 3 : 1;
      const beside: string[] = [];
      for (const margin of [`0 ${-by}px 0 ${by}px`, `${by}px 0 ${-by}px 0`]) {
        await page.locator(MARK).evaluateAll((all, margin) => all.forEach((el) => ((el as HTMLElement).style.margin = margin)), margin);
        beside.push(await shot());
      }
      await letGo(page);
      await page.mouse.move(0, 700);
      await calm(page);
      const [landed, ...off] = await page.evaluate(
        async ([still, ...others]) => {
          const read = async (data: string) => {
            const image = new Image();
            image.src = `data:image/png;base64,${data}`;
            await image.decode();
            const canvas = Object.assign(document.createElement("canvas"), { width: image.width, height: image.height });
            const context = canvas.getContext("2d")!;
            context.drawImage(image, 0, 0);
            return context.getImageData(0, 0, image.width, image.height).data;
          };
          const rest = await read(still!);
          return Promise.all(
            others.map(async (other) => {
              const seen = await read(other);
              let sum = 0;
              for (let i = 0; i < rest.length; i += 4) sum += Math.max(...[0, 1, 2].map((c) => Math.abs(rest[i + c]! - seen[i + c]!)));
              return sum;
            }),
          );
        },
        [await shot(), moving, ...beside],
      );
      // Each engine and system smooths a clip, and a line on its way, a shade otherwise than what
      // is at rest, so no count of pixels fits them all. The measure is the same mark a pixel beside.
      const least = Math.min(...off);
      expect(least, "a pixel beside can be seen").toBeGreaterThan(100);
      expect(landed! / least, `${landed} against ${off.join(" and ")}`).toBeLessThan(0.25);
    });
  }
}
