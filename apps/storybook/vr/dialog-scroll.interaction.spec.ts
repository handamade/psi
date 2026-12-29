import { test, expect } from "@playwright/test";
import type { Locator } from "@playwright/test";
import { bodyOf, focused, gotoHarness, open, openHarness, settle } from "./dialog-harness";
import { knownFault } from "./engines";

/** D201 — only a Dialog's body scrolls. jsdom has no layout, so what stays in
 * view, the lines at the edges and the keyboard are here. No screenshots, so
 * this passes on macOS as well as CI. */

const FIELD_CUT = "WebKit on Linux scrolls to the letters of a focused text field, not to its edge, on a page without Psi too: 4px stay hidden";

const box = async (l: Locator) => (await l.boundingBox())!;
const scrollTo = (body: Locator, top: number | "end") =>
  body.evaluate((el, t) => { el.scrollTop = t === "end" ? el.scrollHeight : (t as number); }, top);
/** Which lines are drawn. On paper the script may not have taken its mark away yet, and the print rule hides the line. */
const edges = (dialog: Locator) =>
  dialog.locator(":scope > div > [class*=frame]").evaluate((el) => {
    const drawn = (side: string) => {
      const css = getComputedStyle(el, side);
      return css.content !== "none" && css.display !== "none";
    };
    return { above: drawn("::before"), below: drawn("::after") };
  });

for (const placement of ["center", "inline-start", "inline-end"]) {
  test(`${placement}: the header and the actions stay while the body scrolls @interaction`, async ({ page }) => {
    const dialog = await openHarness(page, { placement });
    const body = bodyOf(dialog);
    await settle(page);
    const title = dialog.getByRole("heading", { name: "Harness" });
    const done = dialog.getByRole("button", { name: "Done" });
    const before = [await box(title), await box(done)];
    const frame = await box(dialog);
    expect(before[1].y + before[1].height).toBeLessThan(frame.y + frame.height);
    expect(await edges(dialog)).toEqual({ above: false, below: true });

    await scrollTo(body, 200);
    await settle(page);
    expect(await edges(dialog)).toEqual({ above: true, below: true });

    await scrollTo(body, "end");
    await settle(page);
    expect(await edges(dialog)).toEqual({ above: true, below: false });
    expect([await box(title), await box(done)]).toEqual(before);
    const last = await box(dialog.getByText(/^Paragraph 40\./));
    expect(last.y + last.height).toBeLessThan(before[1].y);
    // Nothing else scrolls.
    expect(await dialog.evaluate((d) => [d, d.firstElementChild!].map((el) => el.scrollHeight - el.clientHeight))).toEqual([0, 0]);
  });
}

test("a dialog that fits has no line, no tab stop and is as tall as its content @interaction", async ({ page }) => {
  const dialog = await openHarness(page, { paragraphs: 2 });
  await settle(page);
  expect(await edges(dialog)).toEqual({ above: false, below: false });
  await expect(bodyOf(dialog)).not.toHaveAttribute("tabindex");
  // 24 padding + title 28 or X + 16 + body + 16 + 32 button + 24 padding: the gaps are 16 as before.
  const header = await box(dialog.locator("[class*=header]"));
  const first = await box(dialog.getByText(/^Paragraph 1\./));
  const last = await box(dialog.getByText(/^Paragraph 2\./));
  const footer = await box(dialog.locator("[class*=footer]"));
  expect(first.y - (header.y + header.height)).toBe(16);
  expect(footer.y - (last.y + last.height)).toBe(16);
});

test("a component that draws nothing leaves no gap @interaction", async ({ page }) => {
  const dialog = await openHarness(page, { inside: "empty" });
  const header = await box(dialog.locator("[class*=header]"));
  const footer = await box(dialog.locator("[class*=footer]"));
  expect(footer.y - (header.y + header.height)).toBe(16);
});

test("text for a screen reader alone leaves no gap either @interaction", async ({ page }) => {
  const dialog = await openHarness(page, { paragraphs: 0, inside: "hidden" });
  const header = await box(dialog.locator("[class*=header]"));
  const footer = await box(dialog.locator("[class*=footer]"));
  expect(footer.y - (header.y + header.height)).toBe(16);
});

test("in a dialog that fits, what sticks out of the body is not cut and does not scroll it @interaction", async ({ page }) => {
  const dialog = await openHarness(page, { paragraphs: 2, inside: "popup" });
  await settle(page);
  await expect(bodyOf(dialog)).not.toHaveAttribute("tabindex");
  expect(await edges(dialog)).toEqual({ above: false, below: false });
  // The popup reaches over the actions: its last line takes the press there.
  const popup = await box(dialog.getByTestId("popup"));
  const footer = await box(dialog.locator("[class*=footer]"));
  expect(popup.y + popup.height).toBeGreaterThan(footer.y);
  expect(
    await page.evaluate(([x, y]) => document.elementFromPoint(x, y)?.getAttribute("data-testid"), [popup.x + 5, footer.y + 5]),
  ).toBe("popup");
});

test("the keyboard reaches the body and scrolls it @interaction", async ({ page }) => {
  const dialog = await openHarness(page);
  await settle(page);
  expect(await focused(page)).toBe("button:Close dialog");
  await page.keyboard.press("Tab");
  await expect(page.getByRole("group", { name: "Harness" })).toBeFocused();
  await page.keyboard.press("End");
  await expect.poll(() => edges(dialog)).toEqual({ above: true, below: false });
  await page.keyboard.press("Tab");
  expect(await focused(page)).toBe("button:Remove");
});

for (const placement of ["center", "inline-end"]) {
  test(`${placement}: the first control gets the first focus, not the body @interaction`, async ({ page }) => {
    await openHarness(page, { placement, dismissible: false });
    expect(await focused(page)).toBe("button:Remove");
  });
}

test("a field at the end of a long body gets the first focus, and shows @interaction", async ({ page }) => {
  const dialog = await openHarness(page, { dismissible: false, inside: "field" });
  const field = dialog.getByRole("textbox", { name: "Last field" });
  await expect(field).toBeFocused();
  await expect(field).toBeInViewport({ ratio: 1 });
});

test("a dialog that opens again starts at the top @interaction", async ({ page }) => {
  const dialog = await openHarness(page);
  await scrollTo(bodyOf(dialog), "end");
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await open(page);
  expect(await bodyOf(dialog).evaluate((el) => el.scrollTop)).toBe(0);
});

test("a dialog that opens again gives the first control the focus, not the body @interaction", async ({ page }) => {
  const dialog = await openHarness(page, { dismissible: false });
  await expect(bodyOf(dialog)).toHaveAttribute("tabindex", "0");
  await dialog.getByRole("button", { name: "Done" }).click();
  await expect(dialog).toBeHidden();
  await open(page);
  expect(await focused(page)).toBe("button:Remove");
  await expect(bodyOf(dialog)).toHaveAttribute("tabindex", "0");
});

test("a dialog that opens again shows its focused field @interaction", async ({ page }) => {
  knownFault(["webkit"], FIELD_CUT);
  const dialog = await openHarness(page, { dismissible: false, inside: "field" });
  await scrollTo(bodyOf(dialog), 0);
  await dialog.getByRole("button", { name: "Done" }).click();
  await expect(dialog).toBeHidden();
  await open(page);
  await expect(dialog.getByRole("textbox")).toBeFocused();
  await expect(dialog.getByRole("textbox")).toBeInViewport({ ratio: 1 });
});

test("in a window of 256px, as at 400% zoom, the whole panel scrolls @interaction", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 256 });
  const dialog = await openHarness(page, { width: 720 });
  await settle(page);
  const frame = await box(dialog);
  expect(frame.x).toBe(16);
  expect(frame.width).toBe(288);
  await expect(bodyOf(dialog)).not.toHaveAttribute("tabindex");
  expect(await edges(dialog)).toEqual({ above: false, below: false });
  await expect(dialog.getByText(/^Paragraph 40\./)).not.toBeInViewport();
  await dialog.locator(":scope > div").evaluate((p) => { p.scrollTop = p.scrollHeight; });
  await expect(dialog.getByRole("button", { name: "Done" })).toBeInViewport({ ratio: 1 });
  // Nothing runs out sideways.
  expect(await dialog.locator(":scope > div").evaluate((p) => p.scrollWidth - p.clientWidth)).toBe(0);
});

for (const [name, size] of [["upright", { width: 375, height: 667 }], ["on its side", { width: 667, height: 375 }]] as const) {
  test(`on a phone ${name} the header and the actions stay @interaction`, async ({ page }) => {
    await page.setViewportSize(size);
    const dialog = await openHarness(page, { width: 960 });
    await scrollTo(bodyOf(dialog), 400);
    await expect(dialog.getByRole("heading")).toBeInViewport({ ratio: 1 });
    await expect(dialog.getByRole("button", { name: "Done" })).toBeInViewport({ ratio: 1 });
    expect((await box(bodyOf(dialog))).height).toBeGreaterThan(120);
  });
}

// Straight past 360px, where the panel takes the scrolling over from the body.
test("a keyboard that shrinks the page leaves the focused field in view, and so does its going @interaction", async ({ page }) => {
  knownFault(["webkit"], FIELD_CUT);
  await page.setViewportSize({ width: 375, height: 667 });
  const dialog = await openHarness(page, { inside: "field" });
  const field = dialog.getByRole("textbox");
  await field.focus();
  await expect(field).toBeInViewport({ ratio: 1 });
  for (const height of [330, 667]) {
    await page.setViewportSize({ width: 375, height });
    await settle(page);
    await expect(field).toBeFocused();
    await expect(field).toBeInViewport({ ratio: 1 });
  }
});

test("a phone turned on its side and back keeps the place in a long body @interaction", async ({ page }) => {
  await page.setViewportSize({ width: 640, height: 700 });
  const dialog = await openHarness(page);
  const body = bodyOf(dialog);
  // The paragraph at the top edge of whatever scrolls.
  const reading = dialog.getByText(/^Paragraph 20\./);
  await body.evaluate((el) => {
    const p = [...el.querySelectorAll("p")].find((x) => x.textContent!.startsWith("Paragraph 20."))!;
    el.scrollTop += p.getBoundingClientRect().top - el.getBoundingClientRect().top;
  });
  await settle(page);
  for (const height of [340, 700]) {
    await page.setViewportSize({ width: 640, height });
    await settle(page);
    await expect(reading).toBeInViewport({ ratio: 1 });
  }
});

test("a title of many lines leaves the body 128px, and the panel scrolls to the actions @interaction", async ({ page }) => {
  await page.setViewportSize({ width: 1000, height: 420 });
  const dialog = await openHarness(page, { longTitle: true });
  expect((await box(bodyOf(dialog))).height).toBe(128);
  await dialog.getByRole("button", { name: "Done" }).scrollIntoViewIfNeeded();
  await expect(dialog.getByRole("button", { name: "Done" })).toBeInViewport({ ratio: 1 });
});

test("actions that do not fit in one line take two, and none is cut @interaction", async ({ page }) => {
  await page.setViewportSize({ width: 220, height: 600 });
  const dialog = await openHarness(page);
  const [remove, done, frame] = [
    await box(dialog.getByRole("button", { name: "Remove" })),
    await box(dialog.getByRole("button", { name: "Done" })),
    await box(dialog),
  ];
  expect(done.y).toBeGreaterThanOrEqual(remove.y + remove.height);
  expect(remove.x).toBeGreaterThan(frame.x);
  expect(done.x + done.width).toBeLessThan(frame.x + frame.width);
});

test("a ScrollRegion and a LongList scroll inside the body @interaction", async ({ page }) => {
  let dialog = await openHarness(page, { inside: "region" });
  const region = dialog.getByRole("region", { name: "Import log" });
  await region.scrollIntoViewIfNeeded();
  expect((await box(region)).height).toBe(320);
  await region.evaluate((el) => { el.scrollTop = 200; });
  expect(await region.evaluate((el) => el.scrollTop)).toBe(200);

  dialog = await openHarness(page, { inside: "list", paragraphs: 1 });
  await settle(page);
  expect(await edges(dialog)).toEqual({ above: false, below: false });
  await dialog.getByRole("button", { name: /^Show 29 more/ }).click();
  await expect(dialog.getByRole("region", { name: "Rows" })).toBeVisible();
  await expect(dialog.getByRole("button", { name: "Done" })).toBeInViewport({ ratio: 1 });
});

test("a nested dialog is not cut by the body, and scrolls on its own @interaction", async ({ page }) => {
  await openHarness(page, { inside: "nested" });
  await page.getByRole("button", { name: "Open inner" }).click();
  const inner = page.getByRole("dialog", { name: "Inner" });
  await expect(inner).toBeVisible();
  await inner.evaluate((d) => Promise.all(d.getAnimations().map((a) => a.finished)));
  expect((await box(inner)).width).toBe(400);
  await scrollTo(bodyOf(inner), "end");
  await expect(inner.getByText("Inner line 40", { exact: true })).toBeInViewport({ ratio: 1 });
  await page.keyboard.press("Escape");
  await expect(inner).toBeHidden();
  expect(await focused(page)).toBe("button:Open inner");
});

test("hidden text in the body does not make the dialog itself scroll @interaction", async ({ page }) => {
  const dialog = await openHarness(page);
  await dialog.getByText(/^Paragraph 40\./).evaluate((p) => {
    p.insertAdjacentHTML("beforeend", '<span class="psi-sr-only">hidden words</span>');
  });
  expect(await dialog.evaluate((d) => [d, d.firstElementChild!].map((el) => el.scrollHeight - el.clientHeight))).toEqual([0, 0]);
});

for (const width of [960, 1200] as const) {
  test(`width ${width}: exact with room, 16px free without, text at 640px @interaction`, async ({ page }) => {
    await page.setViewportSize({ width: 1400, height: 800 });
    const dialog = await openHarness(page, { width, paragraphs: 3 });
    expect((await box(dialog)).width).toBe(width);
    expect((await box(dialog.getByText(/^Paragraph 1\./))).width).toBe(640);
    await page.setViewportSize({ width: 900, height: 800 });
    const frame = await box(dialog);
    expect([frame.x, frame.width]).toEqual([16, 868]);
  });
}

test("a table in a wide dialog takes the whole width @interaction", async ({ page }) => {
  await page.setViewportSize({ width: 1400, height: 800 });
  await page.goto("/iframe.html?id=components-dialog--width-1200&globals=theme:light", { waitUntil: "networkidle" });
  const dialog = page.getByRole("dialog");
  await settle(page);
  expect((await box(dialog.getByRole("table"))).width).toBeGreaterThan(1100);
  expect((await box(dialog.getByText(/^Check the suppliers/))).width).toBe(640);
});

test("in forced colours the line stays @interaction", async ({ page }) => {
  await page.emulateMedia({ forcedColors: "active" });
  const dialog = await openHarness(page);
  await settle(page);
  const line = await dialog
    .locator(":scope > div > [class*=frame]")
    .evaluate((el) => {
      const s = getComputedStyle(el, "::after");
      return [s.borderTopStyle, s.borderTopWidth];
    });
  expect(line).toEqual(["solid", "1px"]);
});

test("on paper the whole body prints, without lines @interaction", async ({ page }) => {
  const dialog = await openHarness(page);
  await page.emulateMedia({ media: "print" });
  const last = await box(dialog.getByText(/^Paragraph 40\./));
  const done = await box(dialog.getByRole("button", { name: "Done" }));
  expect(done.y).toBeGreaterThan(last.y + last.height);
  expect(await edges(dialog)).toEqual({ above: false, below: false });
  const frame = await box(dialog);
  expect(frame.height).toBeGreaterThan(done.y + done.height - frame.y);
});

test("closed, the harness shows no dialog @interaction", async ({ page }) => {
  await gotoHarness(page);
  await expect(page.locator("dialog").first()).toBeHidden();
});
