import { test, expect } from "@playwright/test";
import type { Page } from "@playwright/test";
import { engine } from "./engines";

/** D174 — compact density, measured. jsdom has no layout, so heights, fonts
 * and target sizes are read here, in Chromium. No screenshots. */

const GALLERY = "/iframe.html?id=foundations-density--gallery&globals=theme:light";

const box = (page: Page, scope: string, id: string) =>
  page.locator(`[data-testid="${scope}"] [data-testid="${id}"]`).first().evaluate((el) => {
    const r = el.getBoundingClientRect();
    return { h: Math.round(r.height), w: Math.round(r.width), font: getComputedStyle(el).fontSize };
  });

test("compact takes sized controls to 24; default stays 32 @interaction", async ({ page }) => {
  await page.goto(GALLERY, { waitUntil: "networkidle" });
  for (const id of ["button", "input", "select"]) {
    expect((await box(page, "default", id)).h, `${id} default`).toBe(32);
    expect((await box(page, "compact", id)).h, `${id} compact`).toBe(24);
  }
  expect((await box(page, "compact", "icon-button")).h).toBe(24);
  expect((await box(page, "compact", "skeleton")).h).toBe(24);
  expect((await box(page, "default", "skeleton")).h).toBe(40);
});

test("an explicit size wins under compact @interaction", async ({ page }) => {
  await page.goto(GALLERY, { waitUntil: "networkidle" });
  expect((await box(page, "compact", "button-32")).h).toBe(32);
});

test("default nested in compact restores default @interaction", async ({ page }) => {
  await page.goto(GALLERY, { waitUntil: "networkidle" });
  expect((await box(page, "compact", "nested-button")).h).toBe(32);
});

test("compact Table rows are 24 with 12px text; Field labels are 12px @interaction", async ({ page }) => {
  await page.goto(GALLERY, { waitUntil: "networkidle" });
  const rows = await page.locator('[data-testid="compact"] [data-testid="table"] tbody tr').evaluateAll((trs) =>
    trs.map((tr) => ({ h: Math.round(tr.getBoundingClientRect().height), font: getComputedStyle(tr.querySelector("td")!).fontSize })));
  for (const r of rows.slice(0, -1)) expect(r.h).toBe(24); // the last row has no bottom border
  expect(rows[0].font).toBe("12px");
  const label = await page.locator('[data-testid="compact"] label').first().evaluate((el) => getComputedStyle(el).fontSize);
  expect(label).toBe("12px");
  const defaultRow = await page.locator('[data-testid="default"] [data-testid="table"] tbody tr').first()
    .evaluate((tr) => Math.round(tr.getBoundingClientRect().height));
  expect(defaultRow).toBe(40);
});

test("a Table's size prop wins under compact: 40px rows and 14px text @interaction", async ({ page }) => {
  await page.goto(GALLERY, { waitUntil: "networkidle" });
  const t = await page.locator('[data-testid="compact"] [data-testid="table-40"]').evaluate((table) => ({
    rows: [...table.querySelectorAll("tbody tr")].map((tr) => Math.round(tr.getBoundingClientRect().height)),
    head: Math.round(table.querySelector("thead tr")!.getBoundingClientRect().height),
    tdFont: getComputedStyle(table.querySelector("td")!).fontSize,
    thFont: getComputedStyle(table.querySelector("th")!).fontSize,
  }));
  expect(t.head, "header row").toBe(40);
  for (const h of t.rows.slice(0, -1)) expect(h, "body row").toBe(40); // the last row has no bottom border
  expect(t.tdFont, "--psi-table-40-font").toBe("14px");
  expect(t.thFont, "--psi-table-40-header-font").toBe("14px");
});

test("a numeric column keeps tabular figures in its header and body, at the default and an explicit size @interaction", async ({ page }) => {
  await page.goto(GALLERY, { waitUntil: "networkidle" });
  for (const scope of ["default", "compact"]) {
    for (const table of ["table", "table-40"]) {
      const fvn = await page.locator(`[data-testid="${scope}"] [data-testid="${table}"]`).evaluate((el) => ({
        th: getComputedStyle(el.querySelector("thead th[data-numeric]")!).fontVariantNumeric,
        td: getComputedStyle(el.querySelector("tbody td[data-numeric]")!).fontVariantNumeric,
      }));
      expect(fvn.th, `${scope} ${table} numeric header`).toContain("tabular-nums");
      expect(fvn.td, `${scope} ${table} numeric cell`).toContain("tabular-nums");
    }
  }
});

test("every interactive target under compact is at least 24 × 24 @interaction", async ({ page }) => {
  await page.goto(GALLERY, { waitUntil: "networkidle" });
  const small = await page.locator('[data-testid="compact"]').evaluate((root) =>
    [...root.querySelectorAll<HTMLElement>("button, input, select, [role=radio], [role=checkbox], a[href]")]
      .map((el) => {
        // A native checkbox's target is its label or cell; measure the closest clickable box.
        const target = el.matches("input[type=checkbox]") ? (el.closest("label, td, th") as HTMLElement) ?? el : el;
        const r = target.getBoundingClientRect();
        return { what: el.outerHTML.slice(0, 80), w: r.width, h: r.height };
      })
      .filter((t) => t.w < 24 || t.h < 24));
  expect(small).toEqual([]);
});

/* The rest of the spec's section 5, read in the same two sections of the
 * gallery. Each assertion message names the token it checks. */

/** Computed styles of the gallery's parts, in one section. */
const galleryStyles = (page: Page, scope: string) =>
  page.locator(`[data-testid="${scope}"]`).evaluate((root) => {
    const q = (sel: string) => root.querySelector<HTMLElement>(sel)!;
    const segmented = q('[data-testid="segmented"]');
    // Card binds --psi-card-gap on its body: the gap between the body's parts
    // and the body's padding. The body is the card's last child.
    const cardBody = q('[data-testid="card"]').lastElementChild as HTMLElement;
    // The Field around the Input: its label names the input, its root is the
    // label's parent.
    const label = q(`label[for="${q('[data-testid="input"]').id}"]`);
    const field = label.parentElement!;
    const th = q('[data-testid="table"] thead th:not(:first-child)');
    return {
      segmentedHeight: Math.round(segmented.getBoundingClientRect().height),
      cardPaddingTop: getComputedStyle(cardBody).paddingTop,
      cardGap: getComputedStyle(cardBody).rowGap,
      fieldGap: getComputedStyle(field).rowGap,
      labelMinBlockSize: getComputedStyle(label).minBlockSize,
      labelHeight: Math.round(label.getBoundingClientRect().height),
      labelFont: getComputedStyle(label).fontSize,
      thFont: getComputedStyle(th).fontSize,
    };
  });

test("compact takes SegmentedControl, Card, Field and the Table header to their compact values @interaction", async ({ page }) => {
  await page.goto(GALLERY, { waitUntil: "networkidle" });
  const d = await galleryStyles(page, "default");
  const c = await galleryStyles(page, "compact");

  expect(d.segmentedHeight, "--psi-segmented-default-height, default").toBe(32);
  expect(c.segmentedHeight, "--psi-segmented-default-height, compact").toBe(24);

  expect(d.cardPaddingTop, "--psi-card-gap (padding), default").toBe("16px");
  expect(c.cardPaddingTop, "--psi-card-gap (padding), compact").toBe("12px");
  expect(d.cardGap, "--psi-card-gap (gap), default").toBe("16px");
  expect(c.cardGap, "--psi-card-gap (gap), compact").toBe("12px");

  expect(d.fieldGap, "--psi-field-gap, default").toBe("6px");
  expect(c.fieldGap, "--psi-field-gap, compact").toBe("4px");
  expect(d.labelMinBlockSize, "--psi-field-label-height, default").toBe("20px");
  expect(c.labelMinBlockSize, "--psi-field-label-height, compact").toBe("16px");
  expect(d.labelHeight, "--psi-field-label-height (rendered), default").toBe(20);
  expect(c.labelHeight, "--psi-field-label-height (rendered), compact").toBe(16);
  expect(d.labelFont, "--psi-field-label-font, default").toBe("14px");
  expect(c.labelFont, "--psi-field-label-font, compact").toBe("12px");

  expect(d.thFont, "--psi-table-default-header-font, default").toBe("14px");
  expect(c.thFont, "--psi-table-default-header-font, compact").toBe("12px");
});

test("compact takes FieldStack's column gap to 8 @interaction", async ({ page }) => {
  await page.goto(GALLERY, { waitUntil: "networkidle" });
  // The gallery's FieldStack stacks its labels on top, so it has one column and
  // its column-gap computes `normal`. What a start stack and a start Field bind
  // is read instead: an element beside the Input sets column-gap to the token,
  // and its computed value is the token resolved in that section, in px.
  const gap = (scope: string) =>
    page.locator(`[data-testid="${scope}"]`).evaluate((root) => {
      const probe = document.createElement("div");
      probe.style.columnGap = "var(--psi-field-column-gap)";
      root.querySelector('[data-testid="input"]')!.parentElement!.append(probe);
      const value = getComputedStyle(probe).columnGap;
      probe.remove();
      return value;
    });
  expect(await gap("default"), "--psi-field-column-gap, default").toBe("12px");
  expect(await gap("compact"), "--psi-field-column-gap, compact").toBe("8px");
});

const DENSE = "/iframe.html?id=foundations-density--dense-screen&globals=theme:light";

test("a compact screen: Tabs, NavTree, Panel and AppShell take their compact values @interaction", async ({ page }) => {
  await page.goto(DENSE, { waitUntil: "networkidle" });
  const m = await page.evaluate(() => {
    const q = (sel: string) => document.querySelector<HTMLElement>(sel)!;
    const main = q("#storybook-root main");
    // The sidebar is the element AppShell renders just before main.
    const sidebar = main.previousElementSibling as HTMLElement;
    const navLink = q('[data-testid="dense-nav-item"] a');
    return {
      tabHeight: Math.round(q('[data-testid="dense-tab"]').getBoundingClientRect().height),
      navItemMinHeight: getComputedStyle(navLink).minHeight,
      navItemHeight: Math.round(navLink.getBoundingClientRect().height),
      panelPadding: getComputedStyle(q('[data-testid="dense-panel"]')).paddingTop,
      mainPaddingBlock: getComputedStyle(main).paddingBlockStart,
      mainPaddingInline: getComputedStyle(main).paddingInlineStart,
      sidebarPadding: getComputedStyle(sidebar).paddingTop,
    };
  });
  expect(m.tabHeight, "--psi-tabs-default-height").toBe(24);
  expect(m.navItemMinHeight, "--psi-nav-tree-item-height").toBe("24px");
  expect(m.navItemHeight, "--psi-nav-tree-item-height (rendered)").toBe(24);
  expect(m.panelPadding, "--psi-surface-padding").toBe("16px");
  expect(m.mainPaddingBlock, "--psi-app-shell-main-padding-block").toBe("16px");
  expect(m.mainPaddingInline, "--psi-app-shell-main-padding-inline").toBe("16px");
  expect(m.sidebarPadding, "--psi-app-shell-sidebar-padding").toBe("6px");
});

/** Where each sidebar label's text starts: a top-level entry's, a group's and
 * an entry's inside that group. */
const navLabelStarts = (page: Page, dropDensity: boolean) =>
  page.evaluate((drop) => {
    if (drop) document.querySelector("#storybook-root [data-psi-density]")!.removeAttribute("data-psi-density");
    const nav = document.querySelector<HTMLElement>("#storybook-root nav")!;
    const start = (text: string) => {
      const walker = document.createTreeWalker(nav, NodeFilter.SHOW_TEXT);
      for (let n = walker.nextNode(); n; n = walker.nextNode()) {
        if (n.textContent?.trim() === text) {
          const range = document.createRange();
          range.selectNodeContents(n);
          return range.getBoundingClientRect().left;
        }
      }
      throw new Error(`no "${text}" in the sidebar`);
    };
    return { item: start("Prices"), group: start("Risk"), nested: start("Limits") };
  }, dropDensity);

test("a group's label starts where a top-level entry's does, compact and default @interaction", async ({ page }) => {
  await page.goto(DENSE, { waitUntil: "networkidle" });
  const c = await navLabelStarts(page, false);
  expect(c.group, "--psi-nav-tree-icon-gap: group label vs entry label, compact").toBe(c.item);
  expect(c.nested, "--psi-nav-tree-icon-gap: nested entry label vs group label, compact").toBe(c.group);
  const d = await navLabelStarts(page, true);
  expect(d.group, "--psi-nav-tree-icon-gap: group label vs entry label, default").toBe(d.item);
  expect(d.nested, "--psi-nav-tree-icon-gap: nested entry label vs group label, default").toBe(d.group);
});

test("the same screen without compact keeps the default values @interaction", async ({ page }) => {
  await page.goto(DENSE, { waitUntil: "networkidle" });
  // Drop the screen's density attribute: what remains is default density.
  const m = await page.evaluate(() => {
    document.querySelector("#storybook-root [data-psi-density]")!.removeAttribute("data-psi-density");
    const q = (sel: string) => document.querySelector<HTMLElement>(sel)!;
    const main = q("#storybook-root main");
    const sidebar = main.previousElementSibling as HTMLElement;
    const navLink = q('[data-testid="dense-nav-item"] a');
    return {
      tabHeight: Math.round(q('[data-testid="dense-tab"]').getBoundingClientRect().height),
      navItemHeight: Math.round(navLink.getBoundingClientRect().height),
      panelPadding: getComputedStyle(q('[data-testid="dense-panel"]')).paddingTop,
      mainPaddingBlock: getComputedStyle(main).paddingBlockStart,
      mainPaddingInline: getComputedStyle(main).paddingInlineStart,
      sidebarPadding: getComputedStyle(sidebar).paddingTop,
    };
  });
  expect(m.tabHeight, "--psi-tabs-default-height").toBe(40);
  expect(m.navItemHeight, "--psi-nav-tree-item-height").toBe(32);
  expect(m.panelPadding, "--psi-surface-padding").toBe("24px");
  expect(m.mainPaddingBlock, "--psi-app-shell-main-padding-block").toBe("24px");
  expect(m.mainPaddingInline, "--psi-app-shell-main-padding-inline").toBe("24px");
  expect(m.sidebarPadding, "--psi-app-shell-sidebar-padding").toBe("8px");
});

/* ── D196: the rest of compact ─────────────────────────────────────
 * The same sample twice, once in each density, with the sizes an app passes
 * by hand beside the ones it leaves out. */

const REST = "/iframe.html?id=foundations-density--the-rest&globals=theme:light";

/** What the D196 parts measure in one section of the story. */
const restOf = (page: Page, scope: string) =>
  page.locator(`[data-testid="${scope}"]`).evaluate((root) => {
    const q = (id: string) => root.querySelector<HTMLElement>(`[data-testid="${id}"]`)!;
    const height = (el: Element) => Math.round(el.getBoundingClientRect().height);
    const style = (el: Element) => getComputedStyle(el);
    const control = (id: string) => q(id).closest("[data-psi-combobox]")!;
    const padding = (el: Element) => `${style(el).paddingTop} ${style(el).paddingLeft}`;
    const figure = q("bar").querySelector("figure")!;
    const plot = (id: string) => q(id).querySelector("[role=group] svg > g")!.getAttribute("transform");
    const table = q("chart-view").querySelector("table")!;
    return {
      tag: height(q("tag")),
      status: height(q("status")),
      status24: height(q("status-24")),
      status20: height(q("status-20")),
      fieldGap: style(q("field-stack")).rowGap,
      fieldGap24: style(q("field-stack-24")).rowGap,
      gridGap: style(q("grid")).columnGap,
      gridGap16: style(q("grid-16")).columnGap,
      combobox: height(control("combobox")),
      combobox32: height(control("combobox-32")),
      multiple: height(control("combobox-multiple")),
      arrow: Math.round(q("pager").querySelector("nav > button")!.getBoundingClientRect().width),
      arrowHeight: height(q("pager").querySelector("nav > button")!),
      slotWidths: [...new Set([...q("pager").querySelectorAll("[data-only], [aria-current], nav > button")]
        .filter((el) => el.getClientRects().length > 0).map((el) => Math.round(el.getBoundingClientRect().width)))],
      ellipsis: style([...q("pager").querySelectorAll("nav > span[aria-hidden]")].find((el) => el.getClientRects().length > 0)!).fontSize,
      cursorPager: height(q("cursor-pager").querySelector("button")!),
      banner: padding(q("banner")),
      alert: padding(q("inline-alert")),
      toast: padding(q("toast").firstElementChild!),
      message: style(q("banner")).fontSize,
      chart: height(figure),
      across: height(q("bars-across").querySelector("figure")!),
      barPlot: plot("bar"),
      linePlot: plot("line"),
      chartRow: height(table.querySelector("tbody tr")!),
      chartTable: table.dataset.size,
    };
  });

test("the rest of compact: tags, gaps, Combobox, messages and charts @interaction", async ({ page }) => {
  await page.goto(REST, { waitUntil: "networkidle" });
  // Six rows of bars, whose number sets the drawing's height, the same in both.
  const { across } = await restOf(page, "default");
  expect(across).toBeGreaterThan(200);
  expect(await restOf(page, "default")).toEqual({
    tag: 24, status: 24, status24: 24, status20: 20,
    fieldGap: "24px", fieldGap24: "24px", gridGap: "16px", gridGap16: "16px",
    combobox: 32, combobox32: 32, multiple: 32, arrow: 32, arrowHeight: 32, slotWidths: [32], ellipsis: "14px", cursorPager: 32,
    banner: "12px 16px", alert: "12px 16px", toast: "12px 16px", message: "14px",
    chart: 280, across, barPlot: "translate(56,8)", linePlot: "translate(56,8)", chartRow: 32, chartTable: "default",
  });
  expect(await restOf(page, "compact")).toEqual({
    tag: 20, status: 20, status24: 24, status20: 20,
    fieldGap: "16px", fieldGap24: "24px", gridGap: "12px", gridGap16: "16px",
    combobox: 24, combobox32: 32, multiple: 24, arrow: 24, arrowHeight: 24, slotWidths: [24], ellipsis: "12px", cursorPager: 24,
    banner: "8px 12px", alert: "8px 12px", toast: "8px 12px", message: "14px",
    // The drawing keeps the height it is given; its axes take less of it, and it
    // stands 4px closer to the title's bar (D225).
    chart: 276, across: across - 4, barPlot: "translate(40,6)", linePlot: "translate(40,6)", chartRow: 24, chartTable: "default",
  });
});

test("a chart redraws when the density changes, and again when it changes back @interaction", async ({ page }) => {
  await page.goto(REST, { waitUntil: "networkidle" });
  const scope = page.getByTestId("default");
  const plots = () => Promise.all(["bar", "line"].map((id) =>
    scope.getByTestId(id).locator("[role=group] svg > g").first().getAttribute("transform")));
  await scope.evaluate((el) => el.setAttribute("data-psi-density", "compact"));
  await expect.poll(plots).toEqual(["translate(40,6)", "translate(40,6)"]);
  await scope.evaluate((el) => el.removeAttribute("data-psi-density"));
  await expect.poll(plots).toEqual(["translate(56,8)", "translate(56,8)"]);
});

/** How far the pointer reaches each target: the area whose points answer to
 * it, read by asking the page. A drawn box is not enough, because a small
 * button extends its target with a pseudo-element, and a neighbour's may lie
 * over it. */
const targetsIn = (page: Page, root: string) =>
  page.locator(root).evaluate((scope) =>
    [...scope.querySelectorAll<HTMLElement>("button, input, select, a[href], [role^=menuitem]")]
      .filter((el) => el.getClientRects().length > 0 && getComputedStyle(el).visibility !== "hidden")
      .map((el) => {
        // A checkbox answers through its label or its cell, a Combobox's input through the control.
        const target = (el.matches("input[type=checkbox]") && el.closest<HTMLElement>("label, td, th"))
          || (el.matches("input") && el.closest<HTMLElement>("[data-psi-combobox]")) || el;
        target.scrollIntoView({ block: "center" });
        const r = target.getBoundingClientRect();
        if (target !== el) return { what: el.outerHTML.slice(0, 90), w: r.width, h: r.height };
        // Along the two lines through its middle, from 14px outside it.
        const [cx, cy] = [r.left + r.width / 2, r.top + r.height / 2];
        const reach = (from: number, to: number, at: (n: number) => Element | null) => {
          const hits: number[] = [];
          for (let n = from - 14; n <= to + 14; n += 0.5) if (target.contains(at(n))) hits.push(n);
          return hits.length ? hits[hits.length - 1] - hits[0] : 0;
        };
        const w = reach(r.left, r.right, (x) => document.elementFromPoint(x, cy));
        const h = reach(r.top, r.bottom, (y) => document.elementFromPoint(cx, y));
        return { what: el.outerHTML.slice(0, 90), w, h };
      }));

for (const [name, story, root, count] of [
  ["the rest", "the-rest", '[data-testid="compact"]', 15],
  ["a dense screen", "workbench", '[data-testid="workbench"]', 10],
  ["a dialog", "compact-dialog", "dialog[open], [role=dialog]", 5],
  ["a menu", "compact-menu", "[role=menu]", 4],
] as const) {
  test(`everything a person presses in compact answers to 24 × 24: ${name} @interaction`, async ({ page }) => {
    await page.goto(`/iframe.html?id=foundations-density--${story}&globals=theme:light`, { waitUntil: "networkidle" });
    const targets = await targetsIn(page, root);
    expect(targets.length).toBeGreaterThan(count - 1);
    // Points are half a pixel apart, so a 24px side reads as 23.5 or more.
    // Firefox takes a point to the nearest whole pixel first: 23 or more.
    const least = engine() === "firefox" ? 23 : 23.5;
    expect(targets.filter((t) => t.w < least || t.h < least)).toEqual([]);
  });
}

test("a dense row is as tall with a tag in it as without one @interaction", async ({ page }) => {
  await page.goto("/iframe.html?id=foundations-density--workbench&globals=theme:light", { waitUntil: "networkidle" });
  const rows = await page.locator('[data-testid="workbench"] table[data-size]:visible tbody tr').evaluateAll((trs) =>
    trs.slice(0, -1).map((tr) => tr.getBoundingClientRect().height)); // the last row has no bottom border
  expect(rows.length).toBeGreaterThan(1);
  for (const h of rows) expect(h).toBe(24);
});

test("a dialog and a menu take less room in compact @interaction", async ({ page }) => {
  await page.goto("/iframe.html?id=foundations-density--compact-dialog&globals=theme:light", { waitUntil: "networkidle" });
  const dialog = page.getByRole("dialog");
  const inset = await dialog.evaluate((el) =>
    Math.round(el.querySelector("h2")!.getBoundingClientRect().left - el.getBoundingClientRect().left - el.clientLeft));
  expect(inset).toBe(16);
  await page.goto("/iframe.html?id=foundations-density--compact-menu&globals=theme:light", { waitUntil: "networkidle" });
  const items = await page.locator("[role=menu] [role^=menuitem]").evaluateAll((els) => els.map((el) => Math.round(el.getBoundingClientRect().height)));
  expect(new Set(items)).toEqual(new Set([28]));
});

/** D225 — the app frame: the header's row, what starts under it, and the space
 * between the tabs and their panel. */
const frame = (page: Page) =>
  page.evaluate(() => {
    const top = (sel: string) => document.querySelector(sel)!.getBoundingClientRect().top;
    const bar = document.querySelector("header")!.getBoundingClientRect();
    const list = document.querySelector("[role=tablist]")!;
    const tabs = [...list.querySelectorAll("[role=tab]")].map((t) => t.getBoundingClientRect());
    return {
      row: document.querySelector("header > div")!.getBoundingClientRect().height,
      main: top("#main") - bar.bottom,
      sidebar: top("#sidebar") - bar.bottom,
      banner: top("[data-psi-app-shell-banner]") - bar.bottom,
      panel: top("[role=tabpanel]:not([hidden])") - list.getBoundingClientRect().bottom,
      between: tabs[1]!.left - tabs[0]!.right,
    };
  });

const FRAME = (id: string, theme = "light") => `/iframe.html?id=foundations-density--${id}&globals=theme:${theme}`;

test("compact lowers a NavBar to 48px, and the frame starts under it (D225) @interaction", async ({ page }) => {
  for (const [id, row] of [["default-frame", 64], ["compact-frame", 48]] as const) {
    await page.goto(FRAME(id), { waitUntil: "networkidle" });
    const f = await frame(page);
    expect(f.row, id).toBe(row);
    expect([f.main, f.sidebar, f.banner], id).toEqual([0, 0, 0]);
  }
});

test("a bar's height an app sets wins in compact: on the density's element and on the bar (D225) @interaction", async ({ page }) => {
  await page.goto(FRAME("compact-frame"), { waitUntil: "networkidle" });
  for (const sel of ["[data-psi-density]", "header"]) {
    const rule = await page.addStyleTag({ content: `${sel} { --psi-navbar-height: 72px; }` });
    const f = await frame(page);
    expect(f.row, sel).toBe(72);
    expect([f.main, f.sidebar], sel).toEqual([0, 0]);
    await rule.evaluate((el) => el.parentNode?.removeChild(el));
  }
  expect((await frame(page)).row).toBe(48);
  // data-psi-density="default" undoes compact, and not a height set above it.
  const [html, inner] = await page.evaluate(() => {
    const row = () => document.querySelector("header > div")!.getBoundingClientRect().height;
    const cell = document.querySelector("header")!.parentElement!;
    cell.dataset.psiDensity = "default";
    const inner = row();
    document.querySelector<HTMLElement>("[data-psi-density=compact]")!.removeAttribute("data-psi-density");
    document.documentElement.style.setProperty("--psi-navbar-height", "56px");
    return [row(), inner];
  });
  expect(inner).toBe(64);
  expect(html).toBe(56);
});

test("compact puts 12px under a tab list, and --psi-tabs-panel-gap moves the panel alone (D225) @interaction", async ({ page }) => {
  await page.goto(FRAME("default-frame"), { waitUntil: "networkidle" });
  const plain = await frame(page);
  expect(plain.panel).toBe(16);
  await page.addStyleTag({ content: "#main { --psi-tabs-panel-gap: 4px; }" });
  expect(await frame(page)).toEqual({ ...plain, panel: 4 });
  await page.goto(FRAME("compact-frame"), { waitUntil: "networkidle" });
  expect((await frame(page)).panel).toBe(12);
});

test("the density guide's column width holds eight digits and the padding in both densities (D225) @interaction", async ({ page }) => {
  await page.goto(GALLERY, { waitUntil: "networkidle" });
  const read = (id: string) =>
    page.locator(`[data-testid="${id}"] [data-testid="table"]`).evaluate((table) => {
      const td = table.querySelector("tbody td[data-numeric]")!;
      const css = getComputedStyle(td);
      const wide = (parent: Element, style: string, words = "") => {
        const probe = document.createElement("span");
        probe.style.cssText = `position:absolute;white-space:nowrap;${style}`;
        probe.textContent = words;
        parent.append(probe);
        const { width } = probe.getBoundingClientRect();
        probe.remove();
        return width;
      };
      return {
        // The `width` of a TableHeaderCell is worked out in the header's own font.
        column: wide(table.querySelector("thead th[data-numeric]")!, "inline-size:calc(8ch + 2 * var(--psi-table-default-cell-padding-x))"),
        cell: wide(td, "", "12345678") + parseFloat(css.paddingInlineStart) + parseFloat(css.paddingInlineEnd),
      };
    });
  const [plain, compact] = [await read("default"), await read("compact")];
  for (const { column, cell } of [plain, compact]) {
    expect(column + 0.5).toBeGreaterThanOrEqual(cell);
    // And no more than a digit's width to spare.
    expect(column - cell).toBeLessThan(10);
  }
  expect(compact.column).toBeLessThan(plain.column - 15);
});
