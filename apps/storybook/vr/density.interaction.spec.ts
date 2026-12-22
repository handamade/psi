import { test, expect } from "@playwright/test";
import type { Page } from "@playwright/test";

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
