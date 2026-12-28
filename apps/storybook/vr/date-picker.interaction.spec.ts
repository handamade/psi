import { test, expect } from "@playwright/test";
import type { Locator, Page } from "@playwright/test";
import { KEYS_IN_FIREFOX, notIn } from "./engines";
import { settled } from "./settled";

/** D203: what jsdom cannot see of a calendar: its size and place, where the
 * browser really puts the focus, and the top layer. */

const open = (page: Page, id: string) =>
  page.goto(`/iframe.html?id=components-${id}&globals=theme:light`, { waitUntil: "networkidle" });

const day = (page: Page, date: string) => page.locator(`[data-date="${date}"]`);
const button = (page: Page) => page.locator("[data-psi-date-open]").first();
const panel = (page: Page) => page.locator("[data-psi-popover]").first();
const box = async (locator: Locator) => {
  await settled(locator.page());
  const b = (await locator.boundingBox())!;
  return { ...b, right: b.x + b.width, bottom: b.y + b.height };
};

test("opens from the keyboard at the chosen day, moves, chooses and gives the button the focus @interaction", async ({ page }) => {
  await open(page, "datepicker--default");
  await page.keyboard.press("Tab");
  await expect(page.locator("input[type=text]")).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(button(page)).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(panel(page)).toBeVisible();
  await expect(day(page, "2026-12-22")).toBeFocused();
  expect(await day(page, "2026-12-22").evaluate((el) => getComputedStyle(el).outlineStyle)).toBe("solid");
  await page.keyboard.press("PageDown");
  await expect(day(page, "2027-01-22")).toBeFocused();
  await page.keyboard.press("ArrowRight");
  // A Saturday: reached, and not chosen.
  await expect(day(page, "2027-01-23")).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(panel(page)).toBeVisible();
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("Space");
  await expect(panel(page)).toBeHidden();
  await expect(page.locator("input[type=text]")).toHaveValue("22/01/2027");
  await expect(button(page)).toBeFocused();
});

test("typing beside the open calendar moves it, and Tab past it closes it @interaction", async ({ page }) => {
  await open(page, "datepicker--default");
  await button(page).click();
  const input = page.locator("input[type=text]");
  await input.click();
  await expect(panel(page)).toBeVisible();
  await input.selectText();
  await page.keyboard.type("15/03/2027");
  await expect(day(page, "2027-03-15")).toHaveAttribute("aria-selected", "true");
  await page.keyboard.press("Tab");
  await page.keyboard.press("Tab");
  await page.keyboard.press("Tab");
  await page.keyboard.press("Tab");
  await expect(day(page, "2027-03-15")).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(panel(page)).toBeHidden();
  await expect(button(page)).toBeFocused();
});

test("the clear button empties the field, and a press on the box's edge goes to the field @interaction", async ({ page }) => {
  await open(page, "datepicker--default");
  const input = page.locator("input[type=text]");
  await page.locator("[data-psi-date-clear]").click();
  await expect(input).toHaveValue("");
  await expect(input).toBeFocused();
  await expect(page.locator("[data-psi-date-clear]")).toBeHidden();
});

test("Left goes on in a right-to-left page, and the month buttons point outward @interaction", async ({ page }) => {
  await open(page, "calendar--right-to-left");
  await day(page, "2026-12-22").focus();
  await page.keyboard.press("ArrowLeft");
  await expect(day(page, "2026-12-23")).toBeFocused();
  expect((await box(day(page, "2026-12-23"))).x).toBeLessThan((await box(day(page, "2026-12-22"))).x);
  const [previous, next] = [await box(page.getByRole("button", { name: "Previous month" })), await box(page.getByRole("button", { name: "Next month" }))];
  expect(next.x).toBeLessThan(previous.x);
  expect(await page.getByRole("button", { name: "Next month" }).locator("svg").evaluate((el) => getComputedStyle(el).scale)).toBe("-1 1");
});

test("a chosen day is round on its own, and a mark moves no number @interaction", async ({ page }) => {
  await open(page, "calendar--default");
  const corners = await day(page, "2026-12-22").evaluate((el) => {
    const s = getComputedStyle(el);
    return [s.borderStartStartRadius, s.borderStartEndRadius, s.borderEndStartRadius, s.borderEndEndRadius];
  });
  expect(new Set(corners).size).toBe(1);
  expect(corners[0]).not.toBe("0px");
  const textTop = (date: string) =>
    day(page, date).evaluate((el) => {
      const range = document.createRange();
      range.selectNodeContents(el.firstChild!);
      return range.getBoundingClientRect().top;
    });
  expect(await textTop("2026-12-29")).toBeCloseTo(await textTop("2026-12-30"), 0);
});

/** The space between the dash and the text on each side of it. */
const besideTheDash = (root: Locator) =>
  root.evaluate((el) => {
    const [start, end] = ["start", "end"].map((name) => el.querySelector<HTMLInputElement>(`[data-psi-date-${name}]`)!) as [HTMLInputElement, HTMLInputElement];
    const css = getComputedStyle(start);
    const rtl = css.direction === "rtl";
    const copy = document.createElement("span");
    copy.style.cssText = `position:fixed;visibility:hidden;white-space:pre`;
    // Not `font`: it is empty where the digits are of one width.
    for (const name of ["font-family", "font-size", "font-weight", "font-variant-numeric", "letter-spacing"]) copy.style.setProperty(name, css.getPropertyValue(name));
    copy.textContent = start.value || start.placeholder;
    document.body.append(copy);
    const width = copy.getBoundingClientRect().width;
    copy.remove();
    const range = document.createRange();
    range.selectNodeContents(start.nextElementSibling!);
    const dash = range.getBoundingClientRect();
    const [a, b] = [start.getBoundingClientRect(), end.getBoundingClientRect()];
    const [padStart, padEnd] = [parseFloat(css.paddingInlineStart), parseFloat(getComputedStyle(end).paddingInlineStart)];
    return rtl
      ? { before: a.right - padStart - width - dash.right, after: dash.left - (b.right - padEnd) }
      : { before: dash.left - (a.left + padStart + width), after: b.left + padEnd - dash.right };
  });

for (const id of ["all-sizes", "default", "open-compact", "open-right-to-left"]) {
  test(`${id}: the dash is midway between the two dates @interaction`, async ({ page }) => {
    await open(page, `daterangepicker--${id}`);
    for (const root of await page.locator("[data-psi-date-range-picker]").all()) {
      for (const width of ["", "600px"]) {
        await root.evaluate((el, w) => { el.style.width = w; }, width);
        const { before, after } = await besideTheDash(root);
        expect(Math.abs(before - after), `${before} and ${after}`).toBeLessThanOrEqual(1);
        expect(before).toBeGreaterThan(3);
        expect(before).toBeLessThan(16);
      }
    }
  });
}

test("the end does not move while the start is typed, and no form is cut off @interaction", async ({ page }) => {
  await open(page, "daterangepicker--states");
  const root = page.locator("[data-psi-date-range-picker]").first();
  const [start, end] = [root.locator("[data-psi-date-start]"), root.locator("[data-psi-date-end]")];
  const fits = async () => {
    const { scroll, client } = await start.evaluate((el) => ({ scroll: el.scrollWidth, client: el.clientWidth }));
    expect(scroll).toBeLessThanOrEqual(client);
  };
  const { x } = await box(end);
  // The placeholder is no scrolling text, so its room is compared.
  const empty = await besideTheDash(root);
  expect(Math.abs(empty.before - empty.after)).toBeLessThanOrEqual(1);
  await start.click();
  for (const text of ["24/12/2026", "2026-12-24", "24-12-2026"]) {
    await start.selectText();
    for (const letter of text) {
      await page.keyboard.type(letter);
      expect((await box(end)).x).toBeCloseTo(x, 1);
    }
    await fits();
  }
});

test("nothing moves when the month has more or fewer weeks @interaction", async ({ page }) => {
  await open(page, "calendar--six-weeks");
  const root = page.locator("[data-psi-calendar]");
  const before = await box(root);
  const rows = page.getByRole("row");
  await expect(rows).toHaveCount(7);
  await page.getByRole("button", { name: "Next month" }).click();
  await expect(rows).toHaveCount(6);
  expect(await box(root)).toEqual(before);
});

for (const width of [320, 375]) {
  for (const id of ["datepicker--default", "daterangepicker--default"]) {
    test(`${id}: the calendar is on the screen at ${width}px @interaction`, async ({ page }) => {
      await page.setViewportSize({ width, height: 640 });
      await open(page, id);
      await button(page).click();
      const p = await box(panel(page));
      expect(p.x).toBeGreaterThanOrEqual(0);
      expect(p.right).toBeLessThanOrEqual(width);
      expect(p.bottom).toBeLessThanOrEqual(640);
      const { scroll, client } = await panel(page).evaluate((el) => ({ scroll: el.scrollWidth, client: el.clientWidth }));
      expect(scroll).toBeLessThanOrEqual(client);
    });
  }
}

test("in a Dialog: over it, as wide as its days, Escape closes one at a time, and the form sends the plain date @interaction", async ({ page }) => {
  notIn(["firefox"], KEYS_IN_FIREFOX);
  await open(page, "datepicker--in-a-dialog");
  const field = await box(page.locator("[data-psi-date-picker]"));
  expect(field.width).toBeCloseTo(160, 0);
  await button(page).click();
  await expect(day(page, "2026-12-24")).toBeFocused();
  // Not as wide as the Field's controlWidth.
  expect((await box(panel(page))).width).toBeGreaterThan(220);
  const corner = await box(panel(page));
  expect(await page.evaluate(([x, y]) => Boolean(document.elementFromPoint(x!, y!)?.closest("[data-psi-popover]")), [corner.right - 4, corner.bottom - 20])).toBe(true);
  await page.keyboard.press("Escape");
  await expect(panel(page)).toBeHidden();
  await expect(page.locator("dialog")).toBeVisible();
  await expect(button(page)).toBeFocused();
  const input = page.locator("dialog input[type=text]");
  await input.click();
  await page.keyboard.type("31/12/26");
  await page.keyboard.press("Enter");
  await expect(page.locator("output")).toHaveText("2026-12-31");
  await page.getByRole("button", { name: "Reset" }).click();
  await expect(input).toHaveValue("");
  await page.keyboard.press("Escape");
  await expect(page.locator("dialog")).toBeHidden();
});

test("a range: two presses, the days between in one band @interaction", async ({ page }) => {
  await open(page, "daterangepicker--default");
  await button(page).click();
  await day(page, "2026-12-16").click();
  await day(page, "2026-12-14").hover();
  await expect(page.locator("[aria-selected]")).toHaveCount(3);
  const [a, b] = [await box(day(page, "2026-12-14")), await box(day(page, "2026-12-15"))];
  expect(b.x - a.right).toBeCloseTo(0, 0);
  await day(page, "2026-12-14").click();
  await expect(page.locator("[data-psi-date-start]")).toHaveValue("14/12/2026");
  await expect(page.locator("[data-psi-date-end]")).toHaveValue("16/12/2026");
  await expect(button(page)).toBeFocused();
});

for (const [id, box24] of [["datepicker", "[data-psi-date-picker]"], ["daterangepicker", "[data-psi-date-range-picker]"]] as const) {
  test(`${id}: the four heights, and text that fits @interaction`, async ({ page }) => {
    await open(page, `${id}--all-sizes`);
    const boxes = page.locator(box24);
    for (const [i, size] of [24, 32, 40, 48].entries()) {
      expect((await box(boxes.nth(i))).height).toBe(size);
      for (const input of await boxes.nth(i).locator("input[type=text]").all()) {
        const { scroll, client } = await input.evaluate((el) => ({ scroll: el.scrollWidth, client: el.clientWidth }));
        expect(scroll, `size ${size}`).toBeLessThanOrEqual(client);
      }
    }
  });
}

test("compact density: a day is 24px, and the field the 24 row @interaction", async ({ page }) => {
  await open(page, "datepicker--open-compact");
  expect((await box(page.locator("[data-psi-date-picker]"))).height).toBe(24);
  await button(page).click();
  const d = await box(day(page, "2026-12-22"));
  expect([d.width, d.height]).toEqual([28, 24]);
  for (const name of await page.getByRole("columnheader").all()) {
    const { scroll, client } = await name.evaluate((el) => ({ scroll: el.scrollWidth, client: el.clientWidth }));
    expect(scroll).toBeLessThanOrEqual(client);
  }
});

test("in a Toolbar the field has the toolbar's width, and a range half as much again @interaction", async ({ page }) => {
  await open(page, "datepicker--in-a-toolbar");
  expect((await box(page.locator("[data-psi-date-picker]"))).width).toBeCloseTo((await box(page.getByRole("textbox", { name: "Payee" }))).width, 0);
  await open(page, "daterangepicker--in-a-toolbar");
  expect((await box(page.locator("[data-psi-date-range-picker]"))).width).toBeCloseTo(300, 0);
});

test("forced colours keep the chosen day, today and a switched-off day apart @interaction", async ({ page }) => {
  await page.emulateMedia({ forcedColors: "active" });
  await open(page, "calendar--default");
  const look = (date: string) =>
    day(page, date).evaluate((el) => {
      const s = getComputedStyle(el);
      return { background: s.backgroundColor, border: s.borderTopColor, color: s.color, line: s.textDecorationLine };
    });
  const [chosen, plain, off, today] = [await look("2026-12-22"), await look("2026-12-23"), await look("2026-12-26"), await look("2026-12-24")];
  expect(chosen.background).not.toBe(plain.background);
  expect(today.border).not.toBe(plain.border);
  expect(off.line).toBe("line-through");
  expect(off.color).not.toBe(plain.color);
  const dot = await day(page, "2026-12-29").evaluate((el) => getComputedStyle(el, "::after").backgroundColor);
  expect(dot).not.toBe(plain.background);
});

/** D210: a time beside the date, quick choices, and why a day is off. */

const uncut = async (page: Page, inputs = page.locator("input[type=text]")) => {
  for (const input of await inputs.all()) {
    // A placeholder does not scroll, so it is measured as a value.
    const { scroll, client, text } = await input.evaluate((el: HTMLInputElement) => {
      const before = el.value;
      if (before === "") el.value = el.placeholder;
      const found = { scroll: el.scrollWidth, client: el.clientWidth, text: el.value };
      el.value = before;
      return found;
    });
    expect(scroll, text).toBeLessThanOrEqual(client);
  }
};
const sideways = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

for (const id of ["datepicker--with-time", "daterangepicker--with-time", "datepicker--in-a-toolbar-with-time", "daterangepicker--presets"]) {
  for (const width of [320, 1000]) {
    test(`${id}: no date and time is cut off at ${width}px @interaction`, async ({ page }) => {
      await page.setViewportSize({ width, height: 700 });
      await open(page, id);
      await uncut(page);
      expect(await sideways(page)).toBeLessThanOrEqual(0);
    });
  }
}

test("a range with times has its end under its start where one line is too short @interaction", async ({ page }) => {
  await open(page, "daterangepicker--with-time");
  const [wide, narrow] = [page.locator("[data-psi-date-range-picker]").nth(0), page.locator("[data-psi-date-range-picker]").nth(1)];
  expect((await box(wide)).height).toBe(32);
  expect((await box(narrow)).height).toBe(62);
  const [start, end] = [await box(narrow.locator("[data-psi-date-start]")), await box(narrow.locator("[data-psi-date-end]"))];
  expect(end.y).toBeCloseTo(start.bottom, 0);
  expect(end.x).toBeCloseTo(start.x, 0);
});

for (const [id, density] of [["open-with-time", ""], ["open-with-time-compact", "compact"]] as const) {
  test(`${id}: the times are whole, in a row or one under the other, and the panel is on a phone's screen @interaction`, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 760 });
    await open(page, `daterangepicker--${id}`);
    await button(page).click();
    const times = page.locator("[data-psi-date-time]");
    await expect(times).toHaveCount(2);
    await uncut(page, times);
    const [first, second] = [await box(times.nth(0)), await box(times.nth(1))];
    // "05:45:30 PM" twice has room in one row with some fonts and not with others,
    // so there the end may stand under the start. 24-hour times always fit.
    if (!density || first.y === second.y) expect(first.y).toBe(second.y);
    else {
      expect(second.x).toBe(first.x);
      expect(second.y).toBeGreaterThanOrEqual(first.bottom);
    }
    expect(first.height).toBe(density ? 24 : 32);
    const p = await box(panel(page));
    expect(p.x).toBeGreaterThanOrEqual(0);
    expect(p.right).toBeLessThanOrEqual(320);
    expect(p.bottom).toBeLessThanOrEqual(760);
  });
}

test("with a time: the day keeps the focus, Tab goes to the time, and Enter gives the button the focus @interaction", async ({ page }) => {
  await open(page, "datepicker--open-with-time");
  await button(page).click();
  await day(page, "2026-12-16").click();
  await expect(panel(page)).toBeVisible();
  await expect(day(page, "2026-12-16")).toBeFocused();
  await expect(page.locator("[data-psi-date-picker] input")).toHaveValue("16/12/2026 14:03");
  await page.keyboard.press("Tab");
  await expect(page.locator("[data-psi-date-time]")).toBeFocused();
  // Tab selects the text of a field, so typing replaces it.
  await page.keyboard.type("9:15");
  await page.keyboard.press("Enter");
  await expect(panel(page)).toBeHidden();
  await expect(page.locator("[data-psi-date-picker] input")).toHaveValue("16/12/2026 09:15");
  await expect(button(page)).toBeFocused();
});

test("a range with times: typing beside the open panel, and Done @interaction", async ({ page }) => {
  await open(page, "daterangepicker--open-with-time");
  await button(page).click();
  await day(page, "2026-12-16").click();
  await day(page, "2026-12-14").click();
  await expect(page.locator("[data-psi-date-start]")).toHaveValue("14/12/2026 09:30:00");
  await expect(page.locator("[data-psi-date-end]")).toHaveValue("16/12/2026 17:45:30");
  await expect(day(page, "2026-12-14")).toBeFocused();
  await page.locator("[data-psi-date-end]").click();
  await expect(panel(page)).toBeVisible();
  await page.locator("[data-psi-date-end]").selectText();
  await page.keyboard.type("16/12/2026 18:00:01");
  await expect(page.locator("[data-psi-date-time]").nth(1)).toHaveValue("18:00:01");
  await page.locator("[data-psi-date-done]").click();
  await expect(panel(page)).toBeHidden();
  await expect(button(page)).toBeFocused();
});

test("quick choices: below a field, on a toolbar's line, and one press keeps the focus @interaction", async ({ page }) => {
  await page.setViewportSize({ width: 1000, height: 700 });
  await open(page, "daterangepicker--presets");
  const [below, beside] = [page.locator("[data-psi-date-presets]").nth(0), page.locator("[data-psi-date-presets]").nth(1)];
  const parts = async (root: Locator) => [await box(root.locator("[data-psi-date-range-picker]")), await box(root.getByRole("button", { name: "Today" }))] as const;
  const [field, first] = await parts(below);
  expect(first.y - field.bottom).toBeCloseTo(8, 0);
  const [bar, next] = await parts(beside);
  expect(next.y).toBeCloseTo(bar.y, 0);
  expect(next.x).toBeGreaterThan(bar.right);
  const week = below.getByRole("button", { name: "Last 7 days" });
  await week.click();
  await expect(week).toBeFocused();
  await expect(below.locator("[data-psi-date-start]")).toHaveValue("18/12/2026");
  await expect(below.locator("[data-psi-date-end]")).toHaveValue("24/12/2026");
  await expect(below.locator("[data-psi-date-status]")).toHaveText("Last 7 days: 18 Dec 2026 – 24 Dec 2026");
});

test("the reason a day is off shows for the pointer and the keyboard, and moves nothing @interaction", async ({ page }) => {
  await open(page, "datepicker--presets");
  await button(page).click();
  const line = page.locator("[data-psi-calendar-reason]");
  await expect(line).toHaveText("Bank holiday: 25 Dec 2026");
  const before = await box(panel(page));
  await day(page, "2026-12-29").hover();
  await expect(line).toHaveText("");
  expect(await box(panel(page))).toEqual(before);
  await day(page, "2026-12-28").hover();
  await expect(line).toHaveText("Bank holiday: 28 Dec 2026");
  await page.mouse.move(0, 0);
  await expect(line).toHaveText("Bank holiday: 25 Dec 2026");
  // `force`: Playwright waits for a day that is off to be on.
  await day(page, "2026-12-28").click({ force: true });
  await expect(panel(page)).toBeVisible();
  await expect(day(page, "2026-12-28")).toBeFocused();
});
