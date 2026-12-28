import { test, expect } from "@playwright/test";
import type { Page } from "@playwright/test";
import { chromiumOnly } from "./engines";

/** D233: a figure whose digits turn to its new number. The text under them is the
 * new number from the start, so nothing can copy, read or print a wrong one. What is
 * drawn is read in a stopped roll: these set the time of its animations themselves. */

test.describe.configure({ mode: "parallel" });

const PLACES = ["start", "end", "middle", "rtl"] as const;

async function open(page: Page, slow = true, story = "for-tests") {
  await page.goto(`/iframe.html?id=components-rollingfigure--${story}&globals=theme:light`, { waitUntil: "networkidle" });
  if (slow) await page.addStyleTag({ content: ":root { --psi-motion-emphasis-duration: 100s !important; }" });
}

type Scene = { a?: number; b?: number; row?: boolean; corrected?: boolean };
const set = (page: Page, what: "value" | "many" | "locale" | "now", to: number | string | null | Scene) =>
  page.evaluate(
    async ([key, next]) => {
      (window as unknown as { figureTest: Record<string, (v: unknown) => void> }).figureTest[key as string]!(next);
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    },
    [what, to] as const,
  );

/** Stops every animation at a share of its time. */
const stopAt = (page: Page, share: number) =>
  page.evaluate((s) => {
    for (const animation of document.getAnimations()) {
      animation.pause();
      animation.currentTime = s * 100_000;
    }
  }, share);
const finish = (page: Page) =>
  page.evaluate(async () => {
    for (const animation of document.getAnimations()) animation.finish();
    await new Promise((r) => setTimeout(r, 50));
  });

const body = (page: Page, place: string) => page.getByTestId(place).locator("[class*=_body_]");
const drawings = (page: Page) => page.locator("[class*=_over_]");

/** Each drawn piece: its own text, its left edge, and how many lines it is off. */
const pieces = (page: Page, place: string) =>
  body(page, place).evaluate((el) => {
    const line = el.getBoundingClientRect();
    return [...el.querySelectorAll("[class*=_piece_]")].map((piece) => {
      const box = piece.getBoundingClientRect();
      return { text: piece.firstChild!.textContent!, left: box.left, off: (box.top - line.top) / line.height, leaves: piece.className.includes("_leaves_") };
    });
  });

/** The left edge of each character of the real text. */
const letters = (page: Page, place: string) =>
  body(page, place).evaluate((el) => {
    const text = el.querySelector("[class*=_text_]")!.firstChild!;
    return [...text.textContent!].map((char, i) => {
      const range = document.createRange();
      range.setStart(text, i);
      range.setEnd(text, i + 1);
      return { text: char, left: range.getBoundingClientRect().left };
    });
  });

test("the digits start on the old number and end on the new one, wherever the figure stands @interaction", async ({ page }) => {
  await open(page);
  const before = Object.fromEntries(await Promise.all(PLACES.map(async (p) => [p, await letters(page, p)] as const)));
  await set(page, "value", 105000);
  await stopAt(page, 0);
  for (const place of PLACES) {
    const drawn = await pieces(page, place);
    // €950.00: the 9 is the hundreds, which turn to 0 by one line. The rest stays.
    const kept = drawn.filter((p) => p.text !== "1" && p.text !== ",");
    expect(kept.map((p) => p.text).join(""), place).toBe("€050.00");
    kept.forEach((piece, i) => expect(piece.left, `${place}, piece ${i}`).toBeCloseTo(before[place]![i]!.left, 0));
    expect(kept.map((p) => Math.round(p.off)), place).toEqual([0, 1, 0, 0, 0, 0, 0]);
  }
  await stopAt(page, 0.99999);
  for (const place of PLACES) {
    const now = await letters(page, place);
    const drawn = await pieces(page, place);
    expect(drawn.map((p) => p.text).join(""), place).toBe("€1,050.00");
    drawn.forEach((piece, i) => {
      expect(piece.left, `${place}, piece ${i}`).toBeCloseTo(now[i]!.left, 0);
      expect(piece.off, `${place}, piece ${i}`).toBeCloseTo(0, 1);
    });
  }
  await finish(page);
  await expect(drawings(page)).toHaveCount(0);
});

test("the new number is what is selected, read aloud, searched and printed while the digits turn @interaction", async ({ page }) => {
  await open(page);
  await set(page, "value", 123450);
  await expect(drawings(page)).toHaveCount(PLACES.length);
  const line = page.getByTestId("start");
  await expect(drawings(page).first()).toHaveAttribute("aria-hidden", "true");
  expect(await line.ariaSnapshot()).toContain("€1,234.50");
  expect(await line.ariaSnapshot()).not.toContain("950");
  const selected = await line.evaluate((el) => {
    const range = document.createRange();
    range.selectNodeContents(el);
    const selection = getSelection()!;
    selection.removeAllRanges();
    selection.addRange(range);
    return selection.toString();
  });
  expect(selected.replace(/\s+/g, " ").trim()).toBe("€1,234.50 this month");

  const text = body(page, "start").locator("[class*=_text_]");
  await expect(text).toHaveCSS("opacity", "0");
  await page.emulateMedia({ media: "print" });
  await expect(text).toHaveCSS("opacity", "1");
  await expect(drawings(page).first()).toBeHidden();
});

test("under reduced motion nothing is ever drawn over the text @interaction", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await open(page, false);
  await page.evaluate(() => {
    const seen: number[] = ((window as unknown as { seen: number[] }).seen = []);
    new MutationObserver((all) => seen.push(...all.flatMap((m) => [...m.addedNodes]).map(() => 1))).observe(document.querySelector("[data-testid=start]")!, { childList: true, subtree: true });
  });
  await set(page, "value", 123450);
  await expect(page.getByTestId("figure")).toHaveText("€1,234.50");
  // React changes the text in place; a drawing would be a new node.
  expect(await page.evaluate(() => (window as unknown as { seen: number[] }).seen.length)).toBe(0);
  expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
});

test("a new number halfway goes on from where the digits are @interaction", async ({ page }) => {
  await open(page);
  await set(page, "value", 98000);
  await stopAt(page, 0.5);
  /** The digit in the window, in tenths of a line. */
  const shown = async () => {
    const [, , tens] = (await pieces(page, "start")).filter((p) => !p.leaves);
    return { digit: Number(tens!.text) - tens!.off, left: tens!.left };
  };
  const halfway = await shown();
  expect(halfway.digit).toBeGreaterThan(5.2);
  expect(halfway.digit).toBeLessThan(7.9);
  await set(page, "value", 99000);
  await stopAt(page, 0);
  const next = await shown();
  expect(next.digit).toBeCloseTo(halfway.digit, 1);
  expect(next.left).toBeCloseTo(halfway.left, 0);
  await expect(drawings(page)).toHaveCount(PLACES.length);

  // And back: down from there, not round by 9 and 0.
  await stopAt(page, 0.5);
  const again = await shown();
  await set(page, "value", 95000);
  await stopAt(page, 0);
  expect((await shown()).digit).toBeCloseTo(again.digit, 1);
});

test("a place that is lost while it turns goes on from there too @interaction", async ({ page }) => {
  await open(page);
  await set(page, "value", 195000);
  await finish(page);
  await set(page, "value", 595000);
  await stopAt(page, 0.3);
  const halfway = (await pieces(page, "start"))[1]!;
  expect(halfway.off).toBeGreaterThan(0.5);
  await set(page, "value", 95000);
  await stopAt(page, 0);
  const leaving = await body(page, "start").evaluate((el) => {
    const line = el.getBoundingClientRect();
    const piece = el.querySelector("[class*=_leaves_]")!;
    return { text: piece.firstChild!.textContent, off: (piece.getBoundingClientRect().top - line.top) / line.height, through: piece.querySelector("[class*=_above_]")?.textContent?.split("\n").at(-1) };
  });
  expect(leaving.text).toBe("5");
  expect(leaving.off).toBeCloseTo(halfway.off, 1);
  expect(leaving.through).toBe("4");
});

/** How far each drawn piece is from its letter, in the window's px. */
const astray = (page: Page, id: string) =>
  page.getByTestId(id).evaluate((el) => {
    const text = el.querySelector("[class*=_text_]")!.firstChild!;
    const drawn = [...el.querySelectorAll("[class*=_piece_]:not([class*=_leaves_])")];
    return Math.max(...drawn.map((piece, i) => {
      const range = document.createRange();
      range.setStart(text, i);
      range.setEnd(text, i + 1);
      return Math.abs(piece.getBoundingClientRect().left - range.getBoundingClientRect().left);
    }));
  });
const leftOf = (page: Page, id: string) => page.getByTestId(id).locator("[class*=_body_]").evaluate((el) => el.getBoundingClientRect().left);

test("the room of a lost digit is kept on the right side, whatever else moves with it @interaction", async ({ page }) => {
  await open(page, true, "for-layout-tests");
  // One figure of a line gains a digit and the next loses one; the row over a total goes.
  await set(page, "now", { a: 105000, b: 95000, row: false });
  const rolling = ["left", "below", "flex"];
  await stopAt(page, 0.99999);
  for (const id of rolling) expect(await astray(page, id), id).toBeLessThan(1);
  const ends = await Promise.all(rolling.map((id) => leftOf(page, id)));
  await finish(page);
  await expect(drawings(page)).toHaveCount(0);
  for (const [i, id] of rolling.entries()) expect(await leftOf(page, id), id).toBeCloseTo(ends[i]!, 0);
});

test("the digits stand where the letters do in a scaled or zoomed box @interaction", async ({ page }) => {
  await open(page, true, "for-layout-tests");
  for (const b of [106000, 95000]) {
    await set(page, "now", { b });
    await stopAt(page, 0.99999);
    for (const id of ["small", "zoom"]) expect(await astray(page, id), id).toBeLessThan(1.5);
    await finish(page);
  }
});

test("a number corrected before the page is drawn rolls from the one that was seen @interaction", async ({ page }) => {
  await open(page, true, "for-layout-tests");
  await set(page, "now", { a: 11100, corrected: true });
  await stopAt(page, 0);
  const tops = await page.getByTestId("spent").evaluate((el) => {
    const line = el.querySelector("[class*=_body_]")!.getBoundingClientRect();
    return [...el.querySelectorAll("[class*=_piece_]")].map((p) => Math.round((p.getBoundingClientRect().top - line.top) / line.height));
  });
  // €950.00 to €980.00.
  expect(tops).toEqual([0, 0, 3, 0, 0, 0, 0]);
});

test("a struck figure keeps its line, and one that the browser has translated takes the new number @interaction", async ({ page }) => {
  await open(page, true, "for-layout-tests");
  await page.getByTestId("small").locator("[class*=_text_]").evaluate((el) => {
    el.innerHTML = `<font><font>${el.textContent}</font></font>`;
  });
  await set(page, "now", { b: 106000 });
  for (const id of ["small", "struck"]) {
    await expect(page.getByTestId(id)).toHaveText("€1,060.00");
    await expect(page.getByTestId(id).locator("[class*=_over_]")).toHaveCount(0);
  }
  await expect(page.getByTestId("zoom").locator("[class*=_over_]")).toHaveCount(1);
});

test("a change of width halfway goes on from there too @interaction", async ({ page }) => {
  await open(page);
  await set(page, "value", 105000);
  await finish(page);
  await set(page, "value", 98700);
  await stopAt(page, 0.3);
  const mark = async (place: string) => (await pieces(page, place)).find((p) => p.text === ".")!.left;
  const halfway = await Promise.all(PLACES.map(mark));
  await set(page, "value", 98800);
  await stopAt(page, 0);
  for (const [i, place] of PLACES.entries()) expect(await mark(place), place).toBeCloseTo(halfway[i]!, 0);
});

test("many quick changes leave one drawing, the last number, and then nothing @interaction", async ({ page }) => {
  await open(page, false);
  const most = await page.evaluate(async () => {
    const { value } = (window as unknown as { figureTest: { value: (n: number) => void } }).figureTest;
    let max = 0;
    for (let i = 1; i <= 40; i++) {
      value(95000 + i * 977);
      await new Promise((r) => requestAnimationFrame(r));
      max = Math.max(max, document.querySelectorAll("[data-testid=start] [class*=_over_]").length);
    }
    return max;
  });
  expect(most).toBe(1);
  await expect(page.getByTestId("figure").locator("[class*=_text_]")).toHaveText("€1,340.80");
  await expect(drawings(page)).toHaveCount(0);
  await expect(page.getByTestId("figure")).toHaveText("€1,340.80");
});

test("nothing beside it moves while its digits are as many, and a longer number keeps its room until it has gone @interaction", async ({ page }) => {
  await open(page);
  const beside = () => page.getByTestId("beside").evaluate((el) => el.getBoundingClientRect().left);
  const start = await beside();
  await set(page, "value", 11111);
  for (const share of [0, 0.3, 0.7]) {
    await stopAt(page, share);
    expect(await beside()).toBeCloseTo(start, 1);
  }
  await finish(page);
  expect(await beside()).toBeCloseTo(start, 1);

  await set(page, "value", 105000);
  const wide = await beside();
  expect(wide).toBeGreaterThan(start + 10);
  await finish(page);
  expect(await beside()).toBeCloseTo(wide, 1);

  await set(page, "value", 95000);
  for (const share of [0, 0.5, 0.9]) {
    await stopAt(page, share);
    expect(await beside()).toBeCloseTo(wide, 0);
  }
  await finish(page);
  expect(await beside()).toBeCloseTo(start, 1);
});

test("it does not roll when it appears, from or to a missing number, or in another language @interaction", async ({ page }) => {
  await open(page);
  const figure = page.getByTestId("figure");
  await expect(drawings(page)).toHaveCount(0);
  for (const [what, to, text] of [["value", null, "—"], ["value", 123450, "€1,234.50"], ["locale", "de", /^1\.234,50\s€$/], ["many", 3, /./]] as const) {
    await set(page, what, to);
    await expect(figure).toHaveText(text);
    await expect(drawings(page)).toHaveCount(0);
  }
  await set(page, "value", 123460);
  await expect(drawings(page)).toHaveCount(PLACES.length + 3);
});

test("it is as high as the text it stands in for @interaction", async ({ page }) => {
  await open(page);
  const height = (place: string) => page.getByTestId(place).evaluate((el) => el.getBoundingClientRect().height);
  const plain = await height("plain");
  expect(await height("end")).toBe(plain);
  await set(page, "value", 105000);
  expect(await height("end")).toBe(plain);
});

test("no layout runs while the digits turn @interaction", async ({ page }) => {
  chromiumOnly("reads the browser's own count of layouts, which Playwright reaches in Chromium only");
  await open(page);
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Performance.enable");
  const layouts = async () => (await cdp.send("Performance.getMetrics")).metrics.find((m) => m.name === "LayoutCount")!.value;
  await set(page, "value", 105000);
  const before = await layouts();
  await page.waitForTimeout(400);
  expect(await layouts()).toBe(before);
});
