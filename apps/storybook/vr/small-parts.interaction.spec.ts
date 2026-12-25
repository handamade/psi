import { test, expect } from "@playwright/test";
import type { Locator, Page } from "@playwright/test";

/** D206 — what only a browser can say of Chip, Divider, ButtonGroup, a filled
 * Button and a Card pressed as a whole: where a press lands, what is drawn, and
 * that nothing moves when a state changes. */

const open = async (page: Page, id: string, theme = "light") => {
  await page.goto(`/iframe.html?id=components-${id}&globals=theme:${theme}`, { waitUntil: "networkidle" });
};
const css = (el: Locator, name: string) => el.evaluate((e, n) => getComputedStyle(e).getPropertyValue(n), name);
const box = async (el: Locator) => (await el.boundingBox())!;
const rtl = (page: Page) => page.evaluate(() => { document.documentElement.dir = "rtl"; });
const card = (page: Page, text: string) => page.locator("[class*='_card_']").filter({ hasText: text });

// ── Card ─────────────────────────────────────────────────────────

test("a press anywhere on the card is a press on its action @interaction", async ({ page }) => {
  await open(page, "card--pressable");
  const sales = card(page, "Sales");
  const { x, y, width, height } = await box(sales);
  for (const [dx, dy] of [[4, 4], [width - 4, 4], [4, height - 4], [width - 4, height - 4], [width / 2, height / 2]] as const) {
    await page.evaluate(() => { location.hash = ""; });
    await page.mouse.click(x + dx, y + dy);
    await expect.poll(() => page.evaluate(() => location.hash), `${dx}, ${dy}`).toBe("#sales");
  }
});

test("a button in the card is pressed itself, and does not light the card up @interaction", async ({ page }) => {
  await open(page, "card--pressable");
  const sales = card(page, "Sales");
  const rest = await css(sales, "background-color");
  const download = sales.getByRole("button", { name: "Download" });
  await download.click();
  expect(await page.evaluate(() => location.hash)).toBe("");
  await expect(download).toBeFocused();
  await page.waitForTimeout(100);
  expect(await css(sales, "background-color")).toBe(rest);
  await sales.hover({ position: { x: 5, y: 5 } });
  expect(await css(sales, "background-color")).not.toBe(rest);
});

test("a status in the card is part of the press; a group and a scrolling table are not @interaction", async ({ page }) => {
  await open(page, "card--pressable-contents");
  const hash = () => page.evaluate(() => location.hash);
  const clear = () => page.evaluate(() => { location.hash = ""; });

  // Positioned content after the title, and text below a heading that takes focus.
  for (const text of ["Ready", "The rest of the card."]) {
    await clear();
    const b = await box(page.getByText(text));
    await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2);
    await expect.poll(hash, text).toBe("#report");
  }

  await clear();
  await page.getByRole("button", { name: "Copy" }).click({ timeout: 2000 });
  await page.getByRole("button", { name: "Two" }).click({ timeout: 2000 });
  expect(await hash()).toBe("");

  // The rows scroll under the sticky header, their buttons too.
  const region = page.getByRole("region", { name: "Rows" });
  await region.hover();
  await page.mouse.wheel(0, 60);
  await expect.poll(() => region.evaluate((e) => e.scrollTop)).toBeGreaterThan(20);
  const head = await box(page.getByRole("columnheader"));
  for (let y = head.y + 2; y < head.y + head.height - 2; y += 4) {
    const top = await page.evaluate(([px, py]) => document.elementFromPoint(px!, py!)!.closest("th, button")?.tagName, [head.x + 24, y]);
    expect(top).toBe("TH");
  }
});

test("links in a menu, tabs and date fields in a card keep their own press @interaction", async ({ page }) => {
  await open(page, "card--pressable-controls");
  const action = page.getByRole("button", { name: "Account" });
  const presses = async () => Number(await action.getAttribute("data-presses"));
  const hash = () => page.evaluate(() => location.hash);

  // A menu's link and a submenu's: each is followed, and the card is not pressed.
  const more = page.getByRole("button", { name: "More" });
  await more.click();
  await page.getByRole("menuitem", { name: "Statement" }).click();
  await expect.poll(hash).toBe("#statement");
  await more.click();
  await page.getByRole("menuitem", { name: "Move to" }).click();
  await page.getByRole("menuitem", { name: "Archive" }).click();
  await expect.poll(hash).toBe("#archive");

  // A tab, the arrow over the tabs that do not fit, and the panel's text.
  await page.getByRole("tab", { name: "Payments" }).click();
  await expect(page.getByRole("tab", { name: "Payments" })).toHaveAttribute("aria-selected", "true");
  const list = page.getByRole("tablist");
  const from = await list.evaluate((e) => e.scrollLeft);
  const arrow = await box(page.locator("[data-psi-tablist-arrow]"));
  await page.mouse.click(arrow.x + arrow.width / 2, arrow.y + arrow.height / 2);
  await expect.poll(() => list.evaluate((e) => e.scrollLeft)).not.toBe(from);
  await page.getByText("Payments of the account").click();
  expect(await presses()).toBe(0);

  // Every point of a field's box is the field's, its edges and gaps too.
  for (const selector of ["[data-psi-input-box]", "[data-psi-number-input]", "[data-psi-calendar]"]) {
    for (const el of await page.locator(`${selector}:visible`).all()) {
      const outside = await el.evaluate((e) => {
        const r = e.getBoundingClientRect();
        const missed: string[] = [];
        // From 3px: at 2 the first point is outside the round corner.
        for (let x = r.left + 3; x < r.right - 3; x += 6) {
          for (let y = r.top + 3; y < r.bottom - 3; y += 6) {
            if (!e.contains(document.elementFromPoint(x, y))) missed.push(`${Math.round(x)},${Math.round(y)}`);
          }
        }
        return missed;
      });
      expect(outside, selector).toEqual([]);
    }
  }

  // A date is chosen in the panel, whose days stay as they are elsewhere: a
  // positioned day would cover its neighbour's focus ring.
  await page.locator("[data-psi-date-open]").first().click();
  const day = page.locator("[data-psi-popover]:popover-open [role=gridcell]").filter({ hasText: /^17$/ });
  expect(await css(day, "position")).toBe("static");
  expect(await css(page.locator("[data-psi-calendar]:visible [role=gridcell]").filter({ hasText: /^17$/ }).last(), "position")).toBe("static");
  await day.click();
  await expect(page.getByRole("textbox", { name: "Due" })).toHaveValue(/17/);
  expect(await presses()).toBe(0);

  // And the card's own room is still the card's.
  const c = await box(page.locator("[class*='_card_']"));
  await page.mouse.click(c.x + 4, c.y + c.height - 4);
  expect(await presses()).toBe(1);
});

test("the ring is drawn around the card, for the keyboard @interaction", async ({ page }) => {
  await open(page, "card--pressable");
  await page.keyboard.press("Tab");
  const link = page.getByRole("link", { name: "Sales" });
  await expect(link).toBeFocused();
  expect(await css(card(page, "Sales"), "outline-style")).toBe("solid");
  expect(await css(card(page, "Sales"), "outline-width")).toBe("2px");
  expect(await css(link, "outline-style")).toBe("none");
  await page.keyboard.press("Tab");
  expect(await css(card(page, "Sales"), "outline-style")).toBe("none");
});

test("a card with a disabled action does not answer to the pointer @interaction", async ({ page }) => {
  await open(page, "card--pressable");
  const staff = card(page, "Staff");
  const rest = await css(staff, "background-color");
  await staff.hover({ position: { x: 5, y: 5 } });
  expect(await css(staff, "background-color")).toBe(rest);
});

test("choosing a card moves nothing, and says so @interaction", async ({ page }) => {
  await open(page, "card--selected");
  const cards = page.locator("[class*='_card_']");
  const layout = () => page.locator("[role=group] *:not([data-psi-card-mark], [data-psi-card-mark] *)").evaluateAll((els) =>
    els.map((e) => { const r = e.getBoundingClientRect(); return [r.x, r.y, r.width, r.height].map((n) => Math.round(n * 100) / 100).join(); }));
  const before = await layout();
  const { x, y, width, height } = await box(card(page, "Basic"));
  await page.mouse.click(x + width - 4, y + height - 4);
  await expect(page.getByRole("button", { name: "Basic" })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("button", { name: "Team" })).toHaveAttribute("aria-pressed", "false");
  expect(await layout()).toEqual(before);
  await expect(cards.locator("[data-psi-card-mark]")).toHaveCount(1);

  // The mark is in the end corner, in either reading direction.
  const end = async () => {
    const [c, m] = [await box(card(page, "Basic")), await box(page.locator("[data-psi-card-mark]"))];
    return { left: m.x - c.x, right: c.x + c.width - m.x - m.width };
  };
  expect((await end()).right).toBeLessThan(24);
  await rtl(page);
  expect((await end()).left).toBeLessThan(24);
});

test("a selected card's tint stays under the pointer and its edge grows @interaction", async ({ page }) => {
  await open(page, "card--selected");
  const team = card(page, "Team");
  const [tint, ring] = [await css(team, "background-color"), await css(team, "box-shadow")];
  await team.hover({ position: { x: 5, y: 5 } });
  expect(await css(team, "background-color")).toBe(tint);
  expect(await css(team, "box-shadow")).not.toBe(ring);
  await page.mouse.down();
  expect(await css(team, "background-color")).toBe(tint);
  await page.mouse.up();
});

// ── Chip ─────────────────────────────────────────────────────────

test("a chip is as wide on as off, in every size and both densities @interaction", async ({ page }) => {
  for (const id of ["chip--sizes", "chip--compact"]) {
    await open(page, id);
    for (const chip of await page.locator("[data-psi-chip]").all()) {
      const before = await box(chip);
      const pressed = await chip.getAttribute("aria-pressed");
      await chip.click();
      expect(await chip.getAttribute("aria-pressed")).not.toBe(pressed);
      const after = await box(chip);
      expect(after.width).toBeCloseTo(before.width, 1);
      expect(after.height).toBe(before.height);
      expect(after.x).toBeCloseTo(before.x, 1);
    }
  }
});

test("chips have the control heights, and 24 in compact density @interaction", async ({ page }) => {
  const heights = async () => [...new Set(await page.locator("[data-psi-chip]").evaluateAll((els) => els.map((e) => e.getBoundingClientRect().height)))];
  await open(page, "chip--sizes");
  expect(await heights()).toEqual([24, 32, 40, 48]);
  await open(page, "chip--groups");
  expect(await heights()).toEqual([32]);
  await open(page, "chip--compact");
  expect(await heights()).toEqual([24]);
});

test("a row of chips wraps, and a long label ends inside it @interaction", async ({ page }) => {
  await open(page, "chip--narrow");
  const group = await box(page.getByRole("group"));
  const chips = await page.locator("[data-psi-chip]").evaluateAll((els) => els.map((e) => e.getBoundingClientRect().toJSON() as DOMRect));
  expect(new Set(chips.map((c) => c.y)).size).toBeGreaterThan(1);
  for (const c of chips) expect(c.right).toBeLessThanOrEqual(group.x + group.width + 0.5);
});

// ── ButtonGroup ──────────────────────────────────────────────────

const corners = (el: Locator) =>
  el.evaluate((e) => {
    const s = getComputedStyle(e);
    return [s.borderTopLeftRadius, s.borderTopRightRadius, s.borderBottomRightRadius, s.borderBottomLeftRadius].map((r) => r !== "0px");
  });
const LEFT = [true, false, false, true];
const RIGHT = [false, true, true, false];
const NONE = [false, false, false, false];

test("only a group's outer corners are round, around every kind of part @interaction", async ({ page }) => {
  await open(page, "buttongroup--parts");
  const group = (name: string) => page.getByRole("group", { name, exact: true });
  const button = (g: string, name: string) => group(g).getByRole("button", { name, exact: true });
  expect(await corners(button("Send", "Send"))).toEqual(LEFT);
  expect(await corners(button("Send", "More ways to send"))).toEqual(RIGHT);
  expect(await corners(button("Zoom", "Zoom out"))).toEqual(LEFT);
  expect(await corners(button("Zoom", "Zoom in"))).toEqual(RIGHT);
  expect(await corners(button("File", "Copy"))).toEqual(LEFT);
  expect(await corners(button("File", "Rename"))).toEqual(NONE);
  // Its hidden input follows it, and is not a neighbour.
  expect(await corners(button("File", "Replace"))).toEqual(RIGHT);

  // A popover's own buttons are not the group's.
  await button("File", "Rename").click();
  const save = page.getByRole("dialog", { name: "Name" }).getByRole("button", { name: "Save" });
  await expect(save).toBeVisible();
  expect(await corners(save)).toEqual([true, true, true, true]);
  expect(await save.evaluate((e) => getComputedStyle(e, "::after").content)).toBe("none");
  await page.keyboard.press("Escape");

  await rtl(page);
  expect(await corners(button("Send", "Send"))).toEqual(RIGHT);
  expect(await corners(button("Send", "More ways to send"))).toEqual(LEFT);
});

test("one line stands between two buttons, whatever their variants @interaction", async ({ page }) => {
  await open(page, "buttongroup--parts");
  for (const name of ["File", "Mixed"]) {
    const edges = await page.getByRole("group", { name, exact: true }).locator(":is(button, a)").evaluateAll((els) =>
      els.filter((e) => e.getClientRects().length > 0).map((e) => [getComputedStyle(e).borderLeftWidth, getComputedStyle(e, "::after").borderLeftWidth, getComputedStyle(e).borderRightWidth].map(parseFloat)));
    expect(edges.length).toBe(3);
    for (let i = 1; i < 3; i++) expect(edges[i - 1]![2]! + edges[i]![0]! + edges[i]![1]!, `${name} ${i}`).toBe(1);
  }
});

test("the buttons of a group touch, and fill shares its width @interaction", async ({ page }) => {
  await open(page, "buttongroup--parts");
  for (const name of ["Send", "Zoom", "File", "Invoice"]) {
    const boxes = await page.getByRole("group", { name, exact: true }).locator(":is(button, a)").evaluateAll((els) =>
      els.filter((e) => e.getClientRects().length > 0).map((e) => e.getBoundingClientRect().toJSON() as DOMRect));
    for (let i = 1; i < boxes.length; i++) {
      expect(boxes[i]!.x - boxes[i - 1]!.right, `${name} ${i}`).toBeCloseTo(0, 1);
    }
    if (name !== "Invoice") continue;
    expect(boxes[2]!.right - boxes[0]!.x).toBeCloseTo(360, 0);
    expect(boxes[0]!.width).toBeCloseTo(boxes[1]!.width, 0);
    expect(boxes[2]!.width).toBe(boxes[2]!.height);
  }
});

// ── Button and Divider ───────────────────────────────────────────

test("a filled button has its container's width, and its label ends inside it @interaction", async ({ page }) => {
  await open(page, "button--fill-and-icons");
  for (const name of ["Continue", "Add another person to this account", "Read the whole agreement before you sign"]) {
    const el = page.locator("#storybook-root :is(button, a)").filter({ hasText: name });
    expect((await box(el)).width, name).toBe(240);
    const label = await el.locator("> span").evaluate((s) => ({ cut: s.scrollWidth > s.clientWidth, right: s.getBoundingClientRect().right }));
    expect(label.cut, name).toBe(name !== "Continue");
    expect(label.right).toBeLessThanOrEqual((await box(el)).x + 240 - 8);
  }
});

test("iconStart is on the side the reading starts @interaction", async ({ page }) => {
  await open(page, "button--fill-and-icons");
  const button = page.getByRole("button", { name: "Add", exact: true });
  const first = async () => (await box(button.locator("svg").first())).x < (await box(button.locator("span"))).x;
  expect(await first()).toBe(true);
  await rtl(page);
  expect(await first()).toBe(false);
});

test("a divider is one line, as wide as its column or as tall as its row @interaction", async ({ page }) => {
  await open(page, "divider--default");
  const [across, down] = [await box(page.getByRole("separator").first()), await box(page.getByRole("separator").last())];
  expect([across.width, across.height]).toEqual([320, 1]);
  expect(down.width).toBe(1);
  expect(down.height).toBeGreaterThanOrEqual(16);
});

// ── Forced colours ───────────────────────────────────────────────

test("in forced colours a chosen chip and card still differ, and the lines stay @interaction", async ({ page }) => {
  await page.emulateMedia({ forcedColors: "active" });
  await open(page, "chip--groups");
  const chips = page.getByRole("group", { name: "Period" }).locator("[data-psi-chip]");
  expect(await css(chips.nth(1), "background-color")).not.toBe(await css(chips.nth(0), "background-color"));
  await expect(chips.nth(1).locator("svg")).toBeVisible();
  await chips.nth(1).hover();
  await page.keyboard.press("Tab");
  await chips.nth(1).focus();
  expect(await css(chips.nth(1), "outline-color")).not.toBe(await css(chips.nth(1), "background-color"));
  const [bg, fg] = [await css(chips.nth(1), "background-color"), await css(chips.nth(1), "color")];
  expect(bg).not.toBe(fg);

  await open(page, "card--selected");
  expect(await css(card(page, "Team"), "border-top-color")).not.toBe(await css(card(page, "Basic"), "border-top-color"));
  await expect(page.locator("[data-psi-card-mark]")).toBeVisible();

  await open(page, "divider--default");
  expect(await css(page.getByRole("separator").first(), "border-top-width")).toBe("1px");
});
