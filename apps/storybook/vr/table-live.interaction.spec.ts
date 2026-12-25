import { readFileSync } from "node:fs";
import { join } from "node:path";
import { test, expect, type Page } from "@playwright/test";

/** D194 — what jsdom cannot show of a market's cells: which preset an element
 * takes, a flash's hold, fade and view, where a bar lies, and the space wrapped
 * text keeps without a row growing. */

const story = (id: string, more = "", theme = "light") => `/iframe.html?id=data-table-live--${id}&globals=theme:${theme}${more}`;
const open = (page: Page, id: string, more?: string, theme?: string) =>
  page.goto(story(id, more, theme), { waitUntil: "networkidle" });

const resolved = (theme: string) =>
  JSON.parse(readFileSync(join(import.meta.dirname, `../../../packages/tokens/dist/resolved/${theme}.json`), "utf8")) as {
    tokens: Record<string, { hex: string }>;
    direction: { presets: Record<string, Record<string, { hex: string }>> };
  };

/** The colour `html` paints its last `<i>` in, as #rrggbb. */
const painted = (page: Page, html: string, property: string) =>
  page.evaluate(([markup, name]) => {
    const host = document.createElement("div");
    host.innerHTML = markup!;
    document.body.append(host);
    const el = [...host.querySelectorAll("i")].at(-1)!;
    el.style.color = `var(${name})`;
    const context = Object.assign(document.createElement("canvas"), { width: 1, height: 1 }).getContext("2d")!;
    context.fillStyle = getComputedStyle(el).color;
    context.fillRect(0, 0, 1, 1);
    host.remove();
    return `#${[...context.getImageData(0, 0, 1, 1).data].slice(0, 3).map((n) => n.toString(16).padStart(2, "0")).join("")}`;
  }, [html, property]);

/** Equal within one step a channel: the browser and the build round apart. */
const near = (actual: string, expected: string) => {
  const parts = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const [a, b] = [parts(actual), parts(expected)];
  expect(Math.max(...a.map((n, i) => Math.abs(n - b[i]!))), `${actual} is not ${expected}`).toBeLessThanOrEqual(1);
};

test("a theme and a preset nest in either order, and each inner one wins for its own part @interaction", async ({ page }) => {
  await open(page, "market");
  const light = resolved("light").direction.presets;
  const dark = resolved("dark").direction.presets;
  const cases: [string, Record<string, { hex: string }>][] = [
    ["<i></i>", light["green-up"]!],
    ['<p data-psi-direction="red-up"><i></i></p>', light["red-up"]!],
    ['<p data-psi-direction="blue-up"><i></i></p>', light["blue-up"]!],
    ['<div data-psi-direction="blue-up"><p data-psi-theme="dark"><i></i></p></div>', dark["blue-up"]!],
    ['<div data-psi-theme="dark"><p data-psi-direction="blue-up"><i></i></p></div>', dark["blue-up"]!],
    ['<p data-psi-theme="dark" data-psi-direction="red-up"><i></i></p>', dark["red-up"]!],
    ['<div data-psi-direction="red-up"><p data-psi-direction="green-up"><i></i></p></div>', light["green-up"]!],
    ['<div data-psi-direction="red-up"><div data-psi-theme="dark"><p data-psi-direction="blue-up"><i></i></p></div></div>', dark["blue-up"]!],
    ['<p data-psi-direction="no-such"><i></i></p>', light["green-up"]!],
  ];
  for (const [html, preset] of cases) {
    for (const [name, token] of [["--psi-data-up", "dataUp"], ["--psi-fg-down", "fgDown"], ["--psi-table-up-fg", "fgUp"], ["--psi-chart-down", "dataDown"]]) {
      await test.step(`${html} ${name}`, async () => near(await painted(page, html, name!), preset[token!]!.hex));
    }
  }
  near(await painted(page, '<p data-psi-direction="blue-up"><i></i></p>', "--psi-data-buy"), resolved("light").tokens.dataBuy!.hex);
});

const flashOf = (page: Page, row: number) =>
  page.evaluate((n) => {
    const cell = document.querySelectorAll("#storybook-root tbody tr")[n]!.querySelectorAll("td")[3]!;
    return {
      flash: cell.getAttribute("data-psi-table-flash"),
      fading: cell.hasAttribute("data-psi-table-flash-fade"),
      background: getComputedStyle(cell).backgroundColor,
      animations: cell.getAnimations().map((a) => a.effect!.getComputedTiming().duration),
    };
  }, row);
const tick = (page: Page, row: number, by: number) =>
  page.evaluate(([n, d]) => (window as unknown as { __tick: (i: number, by: number) => void }).__tick(n!, d!), [row, by]);

test("a theme's own colour for a component holds inside a preset, and not in a theme inside it @interaction", async ({ page }) => {
  await open(page, "market");
  const got = await page.evaluate(() => {
    // What a theme with componentOverrides: { "table-up-fg": … } emits.
    const style = document.createElement("style");
    style.textContent = `@layer psi.components { [data-psi-theme="own"] { --psi-table-up-fg: rgb(1, 2, 3); --_psi-set-table-up-fg: rgb(1, 2, 3); } }`;
    document.head.append(style);
    const host = document.createElement("div");
    host.innerHTML = `<div data-psi-theme="own"><p data-psi-direction="red-up"></p><div data-psi-theme="dark"><p data-psi-direction="green-up"></p></div></div>`;
    document.body.append(host);
    return [...host.querySelectorAll("p")].map((p) => { p.style.color = "var(--psi-table-up-fg)"; return getComputedStyle(p).color; });
  });
  expect(got[0]).toBe("rgb(1, 2, 3)");
  expect(got[1]).not.toBe("rgb(1, 2, 3)");
});

test("a flash holds, fades and leaves nothing, and a cell out of view gets none @interaction", async ({ page }) => {
  await open(page, "ticking");
  const rest = await flashOf(page, 2);
  await tick(page, 2, 1);
  await expect.poll(async () => (await flashOf(page, 2)).flash).toBe("up");
  const held = await flashOf(page, 2);
  expect(held.fading).toBe(false);
  expect(held.background).not.toBe(rest.background);
  // One look for both: on a busy machine the fade is over before a second one (D208).
  let fade = held;
  await expect.poll(async () => (fade = await flashOf(page, 2)).fading, { intervals: [20] }).toBe(true);
  expect(fade.animations).toEqual([350]);
  await expect.poll(async () => (await flashOf(page, 2)).flash, { timeout: 5000 }).toBeNull();
  expect(await flashOf(page, 2)).toEqual(rest);

  await tick(page, 90, -1);
  await page.waitForTimeout(100);
  expect((await flashOf(page, 90)).flash).toBeNull();
  // The same row, once it is in view.
  await page.evaluate(() => document.querySelectorAll("#storybook-root tbody tr")[90]!.scrollIntoView({ block: "center" }));
  await tick(page, 90, -1);
  await expect.poll(async () => (await flashOf(page, 90)).flash).toBe("down");
});

test("a row that moves, or a table shown again, does not play a flash twice @interaction", async ({ page }) => {
  await open(page, "ticking");
  const lit = () => page.evaluate(() => document.querySelectorAll("[data-psi-table-flash]").length);
  await tick(page, 2, 1);
  await expect.poll(lit).toBeGreaterThan(0);
  await expect.poll(lit, { intervals: [50], timeout: 1500 }).toBe(0);
  const playing = await page.evaluate(() => {
    const row = document.querySelectorAll("#storybook-root tbody tr")[2]!;
    row.parentElement!.append(row);
    return row.querySelectorAll("td")[3]!.getAnimations().length;
  });
  expect(playing).toBe(0);

  const hide = (hidden: boolean) => page.evaluate((h) => { document.querySelector<HTMLElement>("#storybook-root")!.style.display = h ? "none" : ""; }, hidden);
  await hide(true);
  await tick(page, 5, 1);
  await page.waitForTimeout(100);
  await hide(false);
  expect(await lit()).toBe(0);
});

test("under reduced motion the tint goes without a fade @interaction", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await open(page, "ticking");
  const rest = await flashOf(page, 2);
  await tick(page, 2, 1);
  await expect.poll(async () => (await flashOf(page, 2)).flash).toBe("up");
  // How long the fade's attribute stays, watched from inside the page.
  const faded = await page.evaluate(() => new Promise<number>((done) => {
    let from = 0;
    new MutationObserver((records) => {
      for (const { target, attributeName } of records) {
        if (attributeName !== "data-psi-table-flash-fade") continue;
        if ((target as Element).hasAttribute(attributeName)) from = performance.now();
        else if (from > 0) done(performance.now() - from);
      }
    }).observe(document.querySelector("#storybook-root")!, { subtree: true, attributes: true });
  }));
  expect(faded).toBeLessThan(300);
  const after = await flashOf(page, 2);
  expect(after.flash).toBeNull();
  expect(after.background).toBe(rest.background);
});

test("a bar covers its share of the cell from its own side, behind the text, and mirrors @interaction", async ({ page }) => {
  await open(page, "bars");
  const read = () => page.evaluate(() => [...document.querySelectorAll<HTMLElement>("#storybook-root tbody tr:nth-child(4) [data-bar]")].map((cell) => {
    const bar = getComputedStyle(cell, "::before");
    return {
      width: parseFloat(bar.width) / (cell.clientWidth - 8),
      left: parseFloat(bar.left),
      right: parseFloat(bar.right),
      block: [parseFloat(bar.top), parseFloat(bar.bottom)],
      z: bar.zIndex,
      transition: bar.transitionDuration,
    };
  }));
  const [end, start, plain] = await read();
  for (const bar of [end!, start!, plain!]) {
    expect(bar.width).toBeCloseTo(0.8, 2);
    expect(bar.block).toEqual([2, 2]);
    expect(bar.z).toBe("-1");
    expect(bar.transition).toBe("0s");
  }
  expect([end!.right, start!.left, plain!.left]).toEqual([4, 4, 4]);
  await page.evaluate(() => { document.documentElement.dir = "rtl"; });
  const [endRtl, startRtl] = await read();
  expect([endRtl!.left, startRtl!.right]).toEqual([4, 4]);
});

test("the bar is not in the accessibility tree: the cell's name is its text @interaction", async ({ page }) => {
  await open(page, "bars");
  await expect(page.locator("#storybook-root tbody tr").nth(3)).toMatchAriaSnapshot(`
    - row "400 1.0841 1.0848 320 80%":
      - cell "400"
      - cell "1.0841"
      - cell "1.0848"
      - cell "320"
      - cell "80%"
  `);
});

test("wrapped text keeps its space from the row's lines, and a row of one line or a control keeps its height @interaction", async ({ page }) => {
  await open(page, "wrapped");
  for (const [size, space] of [[24, 1], [32, 3], [40, 3], [48, 3]] as const) {
    const m = await page.evaluate((n) => {
      const table = document.querySelector(`[data-testid="wrapped-${n}"]`)!;
      const rows = [...table.querySelectorAll("tr")];
      const cell = rows[0]!.cells[0]!;
      const range = document.createRange();
      range.selectNodeContents(rows[0]!.cells[1]!);
      const inside = [...range.getClientRects()].every((r) => r.right <= rows[0]!.cells[1]!.getBoundingClientRect().right + 0.5);
      const heights = () => rows.map((r) => r.getBoundingClientRect().height);
      const now = heights();
      const padding = [getComputedStyle(cell).paddingTop, getComputedStyle(cell).paddingBottom].map(parseFloat);
      const line = parseFloat(getComputedStyle(cell).lineHeight);
      (table as HTMLElement).style.setProperty("--_psi-table-cell-y", "0px");
      return { now, before: heights(), padding, line, inside, width: table.getBoundingClientRect().width };
    }, size);
    expect(m.padding, `${size}`).toEqual([space, space]);
    expect(m.now[0]! / m.line, `${size}: the text wraps`).toBeGreaterThan(2);
    expect(m.now[0]!, `${size}: the wrapped row grew by the space`).toBeCloseTo(Math.max(size, m.before[0]! + 2 * space), 1);
    expect(m.now.slice(1), `${size}: no other row grew`).toEqual(m.before.slice(1));
    expect(m.now[1]).toBe(size);
    expect(m.inside, `${size}: the hash stays in its cell`).toBe(true);
    expect(m.width).toBe(520);
  }
});

test("a header of three rows with no body gives the frame its edge in every column @interaction", async ({ page }) => {
  await open(page, "edges");
  const m = await page.evaluate(() => {
    const table = document.querySelector('[data-testid="edges"]')!;
    const bottom = Math.max(...[...table.querySelectorAll("th")].map((c) => c.getBoundingClientRect().bottom));
    const reach = [...table.querySelectorAll("th")].filter((c) => Math.abs(c.getBoundingClientRect().bottom - bottom) < 0.5);
    const inner = parseFloat(getComputedStyle(table).borderTopLeftRadius) - 1;
    return {
      inner,
      lines: reach.map((c) => getComputedStyle(c).borderBottomWidth),
      start: parseFloat(getComputedStyle(reach[0]!).borderBottomLeftRadius),
      end: parseFloat(getComputedStyle(table.querySelector("thead tr:first-child > :last-child")!).borderBottomRightRadius),
    };
  });
  expect(m.lines).toEqual(["0px", "0px", "0px", "0px"]);
  expect([m.start, m.end]).toEqual([m.inner, m.inner]);
});

// D208: a test for each story. All of them in one took most of its 30 s, and a
// failure hid the stories after it.
test.describe("no row of an earlier table story grew, but for wrapped text", () => {
  test.describe.configure({ mode: "parallel" });
  const index = JSON.parse(readFileSync(join(import.meta.dirname, "../storybook-static/index.json"), "utf8")) as {
    entries: Record<string, { id: string; type: string; title: string }>;
  };
  const ids = Object.values(index.entries).filter((e) => e.type === "story" && /table|copyable|cursor/i.test(e.title + e.id) && !e.id.startsWith("data-table-live")).map((e) => e.id);

  test("the stories are found @interaction", () => {
    expect(ids.length).toBeGreaterThan(15);
  });

  for (const id of ids) {
    test(`${id} @interaction`, async ({ page }) => {
      await page.goto(`/iframe.html?id=${id}&globals=theme:light`);
      await page.waitForSelector("#storybook-root > *");
      const grown = await page.evaluate(() => {
        const rows = [...document.querySelectorAll("#storybook-root tr")];
        const heights = () => rows.map((r) => r.getBoundingClientRect().height);
        const now = heights();
        document.querySelectorAll<HTMLElement>("#storybook-root table").forEach((t) => t.style.setProperty("--_psi-table-cell-y", "0px"));
        const before = heights();
        // A row with a cell whose text wraps does grow, by the space it now keeps.
        const wraps = (row: Element) => [...(row as HTMLTableRowElement).cells].some((cell) => {
          const range = document.createRange();
          range.selectNodeContents(cell);
          const tops = [...range.getClientRects()].map((r) => r.top);
          return Math.max(...tops) - Math.min(...tops) >= 12;
        });
        return rows.flatMap((r, i) => (now[i] === before[i] || wraps(r) ? [] : [`${r.textContent!.slice(0, 40)}: ${before[i]} → ${now[i]}`]));
      });
      expect(grown).toEqual([]);
    });
  }
});
