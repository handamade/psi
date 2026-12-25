import { test, expect } from "@playwright/test";

/** D126 — what jsdom cannot show: a sticky header stays at the top of the
 * element that scrolls, the container scrolls sideways, and the frame's
 * corners are drawn. Geometry, not screenshots. */

const story = (id: string) => `/iframe.html?id=data-table--${id}&globals=theme:light`;

test("a bare sticky header stays at the top of its scrolling region @interaction", async ({ page }) => {
  await page.goto(story("sticky"), { waitUntil: "networkidle" });
  const m = await page.evaluate(() => {
    const region = document.querySelector<HTMLElement>('[data-testid="sticky-region"]')!;
    const th = region.querySelector("th")!;
    return { scrollTop: region.scrollTop, delta: th.getBoundingClientRect().top - region.getBoundingClientRect().top };
  });
  expect(m.scrollTop).toBe(200);
  expect(m.delta).toBe(0);
});

test("a bare table rounds its corner cells and drops the last row's bottom border @interaction", async ({ page }) => {
  await page.goto(story("size-40"), { waitUntil: "networkidle" });
  const m = await page.evaluate(() => {
    // Scoped to the story root: Storybook's own chrome can contain tables.
    const table = document.querySelector("#storybook-root table")!;
    const firstTh = table.querySelector("thead tr:first-child > :first-child")!;
    const lastRow = table.querySelector("tbody tr:last-child > td:last-child")!;
    return {
      collapse: getComputedStyle(table).borderCollapse,
      tableRadius: parseFloat(getComputedStyle(table).borderTopLeftRadius),
      cornerRadius: parseFloat(getComputedStyle(firstTh).borderTopLeftRadius),
      lastBottom: getComputedStyle(lastRow).borderBottomWidth,
      lastCornerRadius: parseFloat(getComputedStyle(lastRow).borderBottomRightRadius),
    };
  });
  expect(m.collapse).toBe("separate");
  expect(m.cornerRadius).toBeGreaterThan(0);
  expect(m.cornerRadius).toBe(m.tableRadius - 1);
  expect(m.lastCornerRadius).toBe(m.tableRadius - 1);
  expect(m.lastBottom).toBe("0px");
});

test("inside a TableContainer the header sticks, the content scrolls sideways, and the frame is the container's @interaction", async ({ page }) => {
  await page.goto(story("in-container"), { waitUntil: "networkidle" });
  const m = await page.evaluate(() => {
    const c = document.querySelector<HTMLElement>('#storybook-root [role="region"]')!;
    const table = c.querySelector("table")!;
    const th = c.querySelector("th")!;
    return {
      scrollTop: c.scrollTop,
      scrollLeft: c.scrollLeft,
      overflowsInline: c.scrollWidth > c.clientWidth,
      headerDelta: th.getBoundingClientRect().top - (c.getBoundingClientRect().top + c.clientTop),
      containerRadius: parseFloat(getComputedStyle(c).borderTopLeftRadius),
      tableBorder: getComputedStyle(table).borderTopWidth,
      name: c.getAttribute("aria-labelledby") === c.querySelector("caption")!.id,
    };
  });
  expect(m.scrollTop).toBe(200);
  expect(m.scrollLeft).toBe(120);
  expect(m.overflowsInline).toBe(true);
  expect(m.headerDelta).toBe(0);
  expect(m.containerRadius).toBeGreaterThan(0);
  expect(m.tableBorder).toBe("0px");
  expect(m.name).toBe(true);
});

/** D128 — WCAG 2.4.11. A row that sits wholly under the sticky header is
 * inside the scrollport, so without scroll padding the browser treats it as
 * visible and Shift+Tab onto it does not scroll: it stays fully obscured. The
 * container keeps the header's measured size clear, so it scrolls down to the
 * header's bottom edge. Rows are made focusable in the page: the story has no
 * focusable content of its own. */
test("Shift+Tab onto a row under a sticky header scrolls it clear of the header @interaction", async ({ page }) => {
  await page.goto(story("in-container"), { waitUntil: "networkidle" });
  await page.evaluate(() => {
    const c = document.querySelector<HTMLElement>('#storybook-root [role="region"]')!;
    const th = c.querySelector("th")!;
    const cells = [...c.querySelectorAll<HTMLElement>("tbody tr > :first-child")];
    cells.forEach((td) => (td.tabIndex = 0));
    // Put row 5 exactly under the header (its top at the header's top), then
    // focus row 6, just below the header.
    c.scrollTop += cells[5].getBoundingClientRect().top - th.getBoundingClientRect().top;
    cells[6].focus({ preventScroll: true });
  });
  await page.keyboard.press("Shift+Tab");
  const m = await page.evaluate(() => {
    const c = document.querySelector<HTMLElement>('#storybook-root [role="region"]')!;
    const focused = document.activeElement as HTMLElement;
    const cells = [...c.querySelectorAll("tbody tr > :first-child")];
    return {
      index: cells.indexOf(focused),
      padding: getComputedStyle(c).scrollPaddingTop,
      headerHeight: c.querySelector("thead")!.getBoundingClientRect().height,
      gap: focused.getBoundingClientRect().top - c.querySelector("th")!.getBoundingClientRect().bottom,
    };
  });
  expect(m.index).toBe(5);
  expect(m.padding).toBe(`${m.headerHeight}px`);
  expect(m.gap).toBeGreaterThanOrEqual(0);
});

test("the header's height reaches the container and stops there (D212) @interaction", async ({ page }) => {
  await page.goto(story("in-container"), { waitUntil: "networkidle" });
  const read = await page.getByRole("region").first().evaluate((box) => {
    const size = (el: Element) => getComputedStyle(el).getPropertyValue("--_psi-table-head-size");
    return {
      head: Math.round(box.querySelector("thead")!.getBoundingClientRect().height),
      padding: Math.round(parseFloat(getComputedStyle(box).scrollPaddingBlockStart)),
      container: size(box),
      // Inherited, it restyled every cell of the table when the header was measured.
      cell: size(box.querySelector("td")!),
    };
  });
  expect(read.head).toBeGreaterThan(20);
  expect(Math.abs(read.padding - read.head)).toBeLessThanOrEqual(1);
  expect(read.container).toMatch(/px$/);
  expect(read.cell).toBe("");
});

/** D128 — with bodies [rows, rows, empty], the edge is the second body's. And
 * with no head and an empty first body, the top corners are the next one's. */
test("the frame's edges belong to the first and last body that have rows @interaction", async ({ page }) => {
  await page.goto(story("size-40"), { waitUntil: "networkidle" });
  const m = await page.evaluate(() => {
    const table = document.querySelector("#storybook-root table")!;
    const body = table.querySelector("tbody")!;
    const second = body.cloneNode(true) as HTMLElement;
    table.appendChild(second);
    const empty = document.createElement("tbody");
    empty.className = body.className;
    table.appendChild(empty);
    const radius = parseFloat(getComputedStyle(table).borderTopLeftRadius) - 1;
    const last = second.querySelector("tr:last-child > :last-child")!;
    const earlier = body.querySelector("tr:last-child > :last-child")!;
    const bottom = {
      lastBorder: getComputedStyle(last).borderBottomWidth,
      lastRadius: parseFloat(getComputedStyle(last).borderBottomRightRadius),
      earlierBorder: getComputedStyle(earlier).borderBottomWidth,
    };
    table.querySelector("thead")!.remove();
    table.insertBefore(empty.cloneNode(), body);
    const first = body.querySelector("tr:first-child > :first-child")!;
    return { radius, ...bottom, topRadius: parseFloat(getComputedStyle(first).borderTopLeftRadius) };
  });
  expect(m.lastBorder).toBe("0px");
  expect(m.lastRadius).toBe(m.radius);
  expect(m.earlierBorder).toBe("1px");
  expect(m.topRadius).toBe(m.radius);
});

/** D172 — a row is exactly as tall as its size says. The cells were
 * content-box with no block padding set, so the browser's own 1px padding
 * above and below and the 1px border came on top: 35, 43 and 51px. The
 * header row and every body row, the last (which has no border) included. */
for (const size of [32, 40, 48] as const) {
  test(`a size-${size} table's rows are ${size}px @interaction`, async ({ page }) => {
    await page.goto(story(`size-${size}`), { waitUntil: "networkidle" });
    const heights = await page.evaluate(() =>
      [...document.querySelectorAll<HTMLElement>("#storybook-root table tr")].map((tr) => tr.getBoundingClientRect().height),
    );
    expect(heights.length).toBeGreaterThan(2);
    expect(new Set(heights)).toEqual(new Set([size]));
  });
}

/** D181 — the fixed layout takes widths from the header alone, border and
 * padding included, so two tables with different rows share one grid. */
test("fixed-layout tables with the same widths share one column grid @interaction", async ({ page }) => {
  await page.goto(story("column-widths"), { waitUntil: "networkidle" });
  const tables = await page.evaluate(() =>
    [...document.querySelectorAll("#storybook-root table")].map((t) => ({
      widths: [...t.querySelectorAll("th[scope=col]")].map((th) => th.getBoundingClientRect().width),
      // A percentage is of the space inside the frame.
      inner: t.getBoundingClientRect().width - 2 * parseFloat(getComputedStyle(t).borderInlineStartWidth),
      inset: parseFloat(getComputedStyle(t.querySelector("th")!).paddingInlineStart),
      overflowing: [...t.querySelectorAll<HTMLElement>("th, td")].filter((c) => c.scrollWidth > Math.ceil(c.getBoundingClientRect().width)).length,
    })),
  );
  expect(tables).toHaveLength(2);
  expect(tables[0].widths).toEqual(tables[1].widths);
  const [select, name, , pages] = tables[0].widths;
  expect(select).toBe(tables[0].inset + 18);
  expect(name).toBeCloseTo(tables[0].inner * 0.35, 1);
  expect(pages).toBe(96);
  for (const t of tables) expect(t.overflowing).toBe(0);
});

/** D181 — a grouped header's widths come from a colgroup, whose first, empty
 * col leaves the checkbox column its own width. */
test("a colgroup sizes a selectable table with a grouped header @interaction", async ({ page }) => {
  await page.goto(story("two-row-header"), { waitUntil: "networkidle" });
  const m = await page.evaluate(() => {
    const cells = [...document.querySelector<HTMLTableElement>("#storybook-root table")!.tBodies[0].rows[0].cells];
    return { inset: parseFloat(getComputedStyle(cells[0]).paddingInlineStart), widths: cells.map((c) => c.getBoundingClientRect().width) };
  });
  const [select, date, payee, , reference, amount] = m.widths;
  expect(select).toBe(m.inset + 18);
  for (const [got, set] of [[date, 120], [payee, 200], [reference, 160], [amount, 120]]) expect(got).toBeCloseTo(set, 1);
});

test("a TableSortMark beside plain text is centred on it @interaction", async ({ page }) => {
  await page.goto(story("own-sort"), { waitUntil: "networkidle" });
  const offsets = (align: string) =>
    page.evaluate((align) => {
      return [...document.querySelectorAll("#storybook-root th")].map((th) => {
        const mark = th.querySelector<HTMLElement>("[data-mark]")!;
        mark.style.verticalAlign = align;
        const text = document.createRange();
        text.selectNodeContents(th.firstChild!);
        const [a, b] = [text.getBoundingClientRect(), mark.getBoundingClientRect()];
        return Math.abs(a.top + a.height / 2 - (b.top + b.height / 2));
      });
    }, align);
  // `middle` centres on the small letters, just under the middle of the line.
  const own = await offsets("");
  expect(own).toHaveLength(3);
  for (const offset of own) expect(offset).toBeLessThan(2);
  // On the baseline, where an inline mark sits by itself, it is too high.
  for (const offset of await offsets("baseline")) expect(offset).toBeGreaterThan(2);
});

test("two sticky header rows stay one under the other, over the body @interaction", async ({ page }) => {
  await page.goto(story("two-row-header"), { waitUntil: "networkidle" });
  const m = await page.evaluate(() => {
    const region = document.querySelector<HTMLElement>('[data-testid="sticky-region"]')!;
    const top = region.getBoundingClientRect().top;
    const rows = [...region.querySelectorAll("thead tr")];
    const all = region.querySelector("thead th")!.getBoundingClientRect();
    const box = (el: Element) => el.getBoundingClientRect();
    const second = box(rows[1].lastElementChild!);
    return {
      scrollTop: region.scrollTop,
      tops: rows.map((r) => box(r.lastElementChild!).top - top),
      heights: rows.map((r) => box(r).height),
      all: { top: all.top - top, height: all.height },
      // The point in the middle of the second row belongs to it, not to a body row under it.
      onTop: document.elementFromPoint(second.left + 20, second.top + second.height / 2)?.closest("thead") !== null,
      // Each leaf header starts where its column does.
      aligned: [...rows[1].children].every((th, i) => box(th).left === box(region.querySelector("tbody tr")!.children[i + 2]).left),
    };
  });
  expect(m.scrollTop).toBe(200);
  expect(m.tops).toEqual([0, m.heights[0]]);
  expect(m.all).toEqual({ top: 0, height: m.heights[0] + m.heights[1] });
  expect(m.onTop).toBe(true);
  expect(m.aligned).toBe(true);
});

test("a table whose rows all go away meets its frame with its header, and with its rows again when they come back (D218) @interaction", async ({ page }) => {
  await page.goto(story("size-40"), { waitUntil: "networkidle" });
  const [filled, emptied, again] = await page.evaluate(async () => {
    const table = document.querySelector("#storybook-root table")!;
    const cells = [...table.querySelectorAll("thead tr > *")];
    const frame = () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
    const read = async () => {
      await frame();
      const [first, last] = [getComputedStyle(cells[0]!), getComputedStyle(cells.at(-1)!)];
      return { line: first.borderBottomWidth, start: parseFloat(first.borderBottomLeftRadius) > 0, end: parseFloat(last.borderBottomRightRadius) > 0 };
    };
    const body = table.querySelector("tbody")!;
    const rows = [...body.children];
    const seen = [await read()];
    rows.forEach((row) => row.remove());
    seen.push(await read());
    body.append(...rows);
    seen.push(await read());
    return seen;
  });
  expect(filled).toEqual({ line: "1px", start: false, end: false });
  expect(emptied).toEqual({ line: "0px", start: true, end: true });
  expect(again).toEqual(filled);
});

for (const [way, bodies, steps] of [
  ["its only body's rows", 1, ["rows 0"]],
  ["its only body", 1, ["body 0"]],
  ["the last of two bodies' rows", 2, ["rows 1"]],
  ["both bodies' rows, the first one's first", 2, ["rows 0", "rows 1"]],
  ["both bodies' rows, the last one's first", 2, ["rows 1", "rows 0"]],
  ["the last of two bodies", 2, ["body 1"]],
] as const) {
  test(`a table that loses ${way} is drawn as one that never had them (D218) @interaction`, async ({ page }) => {
    await page.goto(story("size-40"), { waitUntil: "networkidle" });
    const seen = await page.evaluate(
      async ({ bodies, steps }) => {
        const table = document.querySelector("#storybook-root table")!;
        const frame = () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
        const read = (table: Element) =>
          [...table.querySelectorAll("tr > *")].map((cell) => {
            const css = getComputedStyle(cell);
            return [css.borderBottomWidth, css.borderBottomLeftRadius, css.borderBottomRightRadius].join(" ");
          });
        if (bodies === 2) table.append(table.querySelector("tbody")!.cloneNode(true));
        const all = [...table.querySelectorAll("tbody")];
        await frame();
        read(table);
        for (const step of steps) {
          const [what, at] = step.split(" ");
          const body = all[Number(at)]!;
          if (what === "body") body.remove();
          else body.replaceChildren();
          await frame();
          read(table);
        }
        // A copy is styled from nothing.
        const copy = table.parentElement!.cloneNode(true) as HTMLElement;
        table.parentElement!.after(copy);
        await frame();
        return { kept: read(table), fresh: read(copy.querySelector("table")!) };
      },
      { bodies, steps },
    );
    expect(seen.kept).toEqual(seen.fresh);
    expect(seen.fresh.filter((cell) => cell.startsWith("0px")).length).toBeGreaterThan(1);
  });
}

test("a two-row header keeps the frame's corners, with rows and without @interaction", async ({ page }) => {
  await page.goto(story("two-row-header"), { waitUntil: "networkidle" });
  const m = await page.evaluate(() => {
    const table = document.querySelector("#storybook-root table")!;
    const css = (el: Element) => getComputedStyle(el);
    const inner = parseFloat(css(table).borderTopLeftRadius) - 1;
    const [first, second] = [...table.querySelectorAll("thead tr")];
    const withRows = {
      start: parseFloat(css(first.firstElementChild!).borderTopLeftRadius),
      end: parseFloat(css(first.lastElementChild!).borderTopRightRadius),
      secondRow: parseFloat(css(second.lastElementChild!).borderTopRightRadius),
      line: css(first.firstElementChild!).borderBottomWidth,
    };
    table.querySelector("tbody")!.replaceChildren();
    return {
      inner,
      withRows,
      empty: {
        start: parseFloat(css(first.firstElementChild!).borderBottomLeftRadius),
        end: parseFloat(css(second.lastElementChild!).borderBottomRightRadius),
        spanningLine: css(first.firstElementChild!).borderBottomWidth,
        groupLine: css(first.lastElementChild!).borderBottomWidth,
        lastLine: css(second.lastElementChild!).borderBottomWidth,
      },
    };
  });
  expect(m.inner).toBeGreaterThan(0);
  expect(m.withRows).toEqual({ start: m.inner, end: m.inner, secondRow: 0, line: "1px" });
  expect(m.empty).toEqual({ start: m.inner, end: m.inner, spanningLine: "0px", groupLine: "1px", lastLine: "0px" });
});

/** D181 — the line `stickyHeader`'s docs give for a header outside a
 * TableContainer. The first half is why it is there. */
for (const padded of [false, true]) {
  test(`a bare sticky header ${padded ? "clears" : "covers"} the focused row ${padded ? "with" : "without"} scroll padding @interaction`, async ({ page }) => {
    await page.goto(story("sticky"), { waitUntil: "networkidle" });
    await page.evaluate((padded) => {
      const region = document.querySelector<HTMLElement>('[data-testid="sticky-region"]')!;
      if (padded) region.style.setProperty("scroll-padding-block-start", "var(--psi-table-default-row-height)");
      const cells = [...region.querySelectorAll<HTMLElement>("tbody tr > :first-child")];
      cells.forEach((td) => (td.tabIndex = 0));
      region.scrollTop += cells[5].getBoundingClientRect().top - region.querySelector("th")!.getBoundingClientRect().top;
      cells[6].focus({ preventScroll: true });
    }, padded);
    await page.keyboard.press("Shift+Tab");
    const gap = await page.evaluate(
      () => document.activeElement!.getBoundingClientRect().top - document.querySelector('[data-testid="sticky-region"] thead')!.getBoundingClientRect().bottom,
    );
    if (padded) expect(gap).toBeGreaterThanOrEqual(0);
    else expect(gap).toBeLessThan(0);
  });
}
