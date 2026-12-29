import { test, expect, type Page } from "@playwright/test";

/** D187 — charts under a real pointer and real keys: hit areas, focus, live
 * text and forced colours. jsdom has no layout, so no pointer can miss a bar
 * there. No screenshots, so it passes on macOS as well as CI. */

const open = (page: Page, id: string) => page.goto(`/iframe.html?id=charts-${id}&globals=theme:light`, { waitUntil: "networkidle" });
const plot = (page: Page) => page.getByRole("group", { name: /Use the arrow keys/ });
const tip = (page: Page) => plot(page).locator("[data-placement]");
const spoken = (page: Page) => plot(page).locator("[aria-live]");

test("a bar chart answers the pointer at both of its ends @interaction", async ({ page }) => {
  await open(page, "barchart--short-amounts");
  const box = (await plot(page).locator("svg").first().boundingBox())!;
  const hits = await plot(page).locator("rect").evaluateAll((all) =>
    all.map((el) => el.getBoundingClientRect()).filter((r) => r.height > 100).map((r) => [r.left, r.right]),
  );
  const left = Math.min(...hits.map((h) => h[0]!));
  const right = Math.max(...hits.map((h) => h[1]!));
  // A grid line runs from one edge of the plot to the other.
  const grid = await plot(page).locator("svg line").first().evaluate((el) => { const r = el.getBoundingClientRect(); return [r.left, r.right] as const; });
  expect(Math.abs(left - grid[0])).toBeLessThan(1);
  expect(Math.abs(right - grid[1])).toBeLessThan(1);
  const y = box.y + box.height / 2;
  await page.mouse.move(left + 1, y);
  await expect(tip(page)).toContainText("EUR");
  await expect(tip(page)).toContainText("+5.00m");
  await page.mouse.move(right - 1, y);
  await expect(tip(page)).toContainText("AUD");
  await expect(tip(page)).toContainText("+1.75m");
  // A pointer says nothing.
  await expect(spoken(page)).toHaveText("");
});

test("the arrow keys read a chart by the minute @interaction", async ({ page }) => {
  await open(page, "linechart--intraday");
  await page.keyboard.press("Tab");
  while (!(await plot(page).evaluate((el) => el === document.activeElement))) await page.keyboard.press("Tab");
  await page.keyboard.press("ArrowRight");
  await expect(spoken(page)).toHaveText(/^2 Mar 2026(,| at) 09:00: EUR\/USD 1\.\d{5}$/);
  await page.keyboard.press("ArrowRight");
  await expect(spoken(page)).toHaveText(/^2 Mar 2026(,| at) 09:01: /);
  await page.keyboard.press("End");
  await expect(spoken(page)).toHaveText(/^2 Mar 2026(,| at) 10:29: /);
  await expect(tip(page)).toContainText("10:29");
  await page.keyboard.press("Escape");
  await expect(tip(page)).toBeHidden();
  await expect(plot(page)).toBeFocused();
});

for (const id of ["linechart--intraday", "linechart--several-days", "linechart--days-without-weekends", "candlestickchart--intraday", "candlestickchart--tile-compact", "candlestickchart--year-of-days", "candlestickchart--year-tile"]) {
  test(`the time labels stand apart and inside the chart, ${id} @interaction`, async ({ page }) => {
    await page.setViewportSize({ width: 1200, height: 800 });
    await open(page, id);
    const { labels, end } = await plot(page).evaluate((el) => ({
      labels: [...el.querySelectorAll('text[text-anchor="middle"]')].map((t) => ({ text: t.textContent, l: t.getBoundingClientRect().left, r: t.getBoundingClientRect().right })),
      end: el.getBoundingClientRect().right,
    }));
    expect(labels.length).toBeGreaterThan(3);
    for (let i = 1; i < labels.length; i++) expect(labels[i]!.l - labels[i - 1]!.r, `${labels[i - 1]!.text} and ${labels[i]!.text}`).toBeGreaterThanOrEqual(8);
    expect(labels.at(-1)!.r).toBeLessThanOrEqual(end);
  });
}

test("new data under a chosen point is shown and not spoken @interaction", async ({ page }) => {
  await open(page, "linechart-live--live");
  await plot(page).focus();
  await page.keyboard.press("Home");
  const line = await spoken(page).textContent();
  expect(line).toMatch(/^2 Mar 2026(,| at) 09:00: EUR\/USD 1\.08/);
  const lines = await page.evaluateHandle(() => {
    const heard: (string | null)[] = [];
    const region = document.querySelector('[role="group"] [aria-live]')!;
    new MutationObserver(() => heard.push(region.textContent)).observe(region, { childList: true, characterData: true, subtree: true });
    return heard;
  });
  // A click would move focus out of the plot and close the tooltip.
  for (let i = 0; i < 3; i++) await page.locator("[data-tick]").evaluate((el: HTMLElement) => el.click());
  await expect(tip(page)).toContainText("1.11");
  expect(await lines.jsonValue()).toEqual([]);
  await page.keyboard.press("Home");
  await expect(spoken(page)).toHaveText(/EUR\/USD 1\.11/);
});

test("the table has the newest data when it is shown @interaction", async ({ page }) => {
  await open(page, "linechart-live--live");
  for (let i = 0; i < 2; i++) await page.getByRole("button", { name: "New rates" }).click();
  await page.getByRole("tab", { name: "Table" }).click();
  const first = page.getByRole("row").nth(1);
  await expect(first).toContainText("1.10");
  await page.getByRole("button", { name: "New rates" }).click();
  await expect(first).toContainText("1.11");
});

test("forced colours keep the zero line, the crosshair and the grid @interaction", async ({ page }) => {
  await page.emulateMedia({ forcedColors: "active" });
  const strokes = () =>
    plot(page).evaluate((el) => {
      const probe = document.createElement("span");
      document.body.append(probe);
      const system = (name: string) => {
        probe.style.color = name;
        return getComputedStyle(probe).color;
      };
      const named: Record<string, string> = { [system("GrayText")]: "GrayText", [system("CanvasText")]: "CanvasText" };
      const seen = [...el.querySelectorAll("svg line")].map((line) => named[getComputedStyle(line).stroke] ?? "other");
      probe.remove();
      return [...new Set(seen)].sort();
    });
  await open(page, "barchart--negative");
  expect(await strokes()).toEqual(["CanvasText", "GrayText"]);
  await open(page, "linechart--intraday");
  expect(await strokes()).toEqual(["GrayText"]);
  await plot(page).focus();
  await page.keyboard.press("ArrowRight");
  expect(await strokes()).toEqual(["CanvasText", "GrayText"]);
});

/** Sets the density, and starts a server-drawn chart's wait for React again and holds it there: left running,
 * it ends 4 seconds after the chart is drawn and shows the chart, which a slow run reaches before the test does. */
const waitForReact = (page: Page, density: string) =>
  page.evaluate((density) => {
    document.getElementById("storybook-root")!.setAttribute("data-psi-density", density);
    const svg = document.querySelector<SVGElement>("figure svg[width='480']")!;
    svg.style.animation = "none";
    svg.getBoundingClientRect();
    svg.style.animation = "";
    for (const wait of svg.getAnimations()) wait.pause();
  }, density);

for (const density of ["default", "compact"]) {
  test(`a server-drawn chart of a fixed width does not move when React takes over, ${density} (D207) @interaction`, async ({ page }) => {
    await page.goto("/iframe.html?id=charts-linechart--server-drawn&globals=theme:light", { waitUntil: "networkidle" });
    await waitForReact(page, density);
    const chart = page.locator("figure svg[width='480']");
    const at = (await chart.boundingBox())!;
    const picture = async () => (await page.screenshot({ clip: at })).toString("base64");
    const show = (visibility: string) => chart.evaluate((el: SVGElement, v) => { el.style.visibility = v; }, visibility);
    // Where the browser redraws only a part of a chart, a single marker say, the edges of the lines
    // beside it come out a few shades off. So each picture is of a chart drawn whole, from nothing.
    const shot = async () => {
      await show("hidden");
      const blank = await picture();
      await show("");
      return { blank, drawn: await picture() };
    };
    const { blank, drawn: before } = await shot();
    await page.evaluate(() => window.dispatchEvent(new Event("psi-hydrate")));
    await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
    // React has taken over: the plot answers a key.
    await page.locator("figure [role=group]").focus();
    await page.keyboard.press("ArrowRight");
    await expect(page.locator("[data-psi-chart-layout] ~ [role=tooltip], [popover]").first()).toBeAttached();
    await page.keyboard.press("Escape");
    await page.locator("figure [role=group]").blur();
    const { drawn: after } = await shot();
    expect(after).not.toBe(blank);
    // Drawn where it stays, or, where the layout is not the default one, not yet drawn.
    expect(before).toBe(density === "default" ? after : blank);
  });
}

test("a server-drawn chart that no React takes over shows by itself, where the layout is not the default one (D207) @interaction", async ({ page }) => {
  await page.goto("/iframe.html?id=charts-linechart--server-drawn&globals=theme:light", { waitUntil: "networkidle" });
  await waitForReact(page, "compact");
  const clips = await page.evaluate(() => {
    const svg = document.querySelector("figure svg[width='480']")!;
    const before = getComputedStyle(svg).clipPath;
    for (const wait of svg.getAnimations()) wait.finish();
    return [before, getComputedStyle(svg).clipPath];
  });
  expect(clips[0]).toMatch(/^inset\(\d{4,}/);
  expect(clips[1]).toBe("none");
});

// The words between a date and its time are the browser's: "," or " at".
test("Shift with an arrow key crosses 1,000 rows in 20 presses, and Page Down is left to the page (D214) @interaction", async ({ page }) => {
  await open(page, "linechart--thousand-rows");
  await expect(plot(page)).toHaveAccessibleName(/with Shift for larger steps\.$/);
  await plot(page).focus();
  await page.keyboard.press("Home");
  await expect(spoken(page)).toHaveText(/^2 Mar 2026(,| at) 05:00: /);
  await page.keyboard.press("Shift+ArrowRight");
  await expect(spoken(page)).toHaveText(/^2 Mar 2026(,| at) 05:50: /);
  await page.keyboard.press("ArrowLeft");
  await expect(spoken(page)).toHaveText(/^2 Mar 2026(,| at) 05:49: /);
  for (let i = 0; i < 20; i++) await page.keyboard.press("Shift+ArrowRight");
  await expect(spoken(page)).toHaveText(/^2 Mar 2026(,| at) 21:39: /);
  await page.evaluate(() => (document.body.style.minHeight = "3000px"));
  await page.keyboard.press("PageDown");
  await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(100);
  await expect(spoken(page)).toHaveText(/^2 Mar 2026(,| at) 21:39: /);
});

test("a night on a time axis: the pointer finds the nearest row, and the tooltip says its time and zone (D214) @interaction", async ({ page }) => {
  await open(page, "linechart--week-in-time");
  // The first gap is the weekend: from Friday 16:00, hit area 9 of 44, to Monday 08:00.
  const [friday, monday] = await plot(page).locator("rect").evaluateAll((all) =>
    all.map((el) => el.getBoundingClientRect()).filter((r) => r.height > 100).slice(8, 10).map((r) => ({ left: r.left, right: r.right, y: r.top + r.height / 2 })),
  );
  expect(friday!.right - friday!.left).toBeGreaterThan(100);
  await page.mouse.move(friday!.right - 2, friday!.y);
  await expect(tip(page)).toContainText(/6 Mar 2026(,| at) 16:00 GMT/);
  await page.mouse.move(monday!.left + 2, monday!.y);
  await expect(tip(page)).toContainText(/9 Mar 2026(,| at) 08:00 GMT/);
});

for (const id of ["linechart--week-in-time", "linechart--week-closed-hours", "linechart--week-closed-hours-narrow", "barchart--closed-hours"]) {
  test(`labels on a time axis stand apart, inside the chart and clear of the cuts, ${id} (D214) @interaction`, async ({ page }) => {
    await open(page, id);
    const { labels, cuts, end } = await plot(page).evaluate((el) => {
      const box = (node: Element) => { const r = node.getBoundingClientRect(); return { l: r.left, r: r.right, t: r.top, b: r.bottom }; };
      // Browsers disagree on the box of a text and on a path's stroke: from its lowest point with the stroke, to the top of the digits.
      const ink = document.createElement("canvas").getContext("2d")!;
      const labels = [...el.querySelectorAll<SVGTextElement>('text[text-anchor="middle"]')].map((node) => {
        const css = getComputedStyle(node);
        ink.font = `${css.fontWeight} ${css.fontSize} ${css.fontFamily}`;
        return { ...box(node), t: node.getScreenCTM()!.f + Number(node.getAttribute("y")) - ink.measureText(node.textContent!).actualBoundingBoxAscent };
      });
      const cuts = [...el.querySelectorAll<SVGPathElement>("[data-psi-chart-cut]")].map((node) => {
        const own = node.getBBox();
        return { ...box(node), b: node.getScreenCTM()!.f + own.y + own.height + parseFloat(getComputedStyle(node).strokeWidth) / 2 };
      });
      return { labels, cuts, end: box(el).r };
    });
    expect(labels.length).toBeGreaterThan(2);
    for (let i = 1; i < labels.length; i++) expect(labels[i]!.l - labels[i - 1]!.r).toBeGreaterThanOrEqual(8);
    expect(labels.at(-1)!.r).toBeLessThanOrEqual(end);
    expect(cuts).toHaveLength(id.endsWith("in-time") ? 0 : 4);
    expect(cuts.flatMap((cut) => labels.filter((label) => cut.b > label.t && cut.r > label.l && cut.l < label.r).map((label) => ({ cut, label })))).toEqual([]);
  });
}

test("forced colours keep the marks of closed hours (D214) @interaction", async ({ page }) => {
  await page.emulateMedia({ forcedColors: "active" });
  await open(page, "linechart--week-closed-hours");
  const [mark, text] = await plot(page).evaluate((el) => {
    const probe = document.createElement("span");
    probe.style.color = "CanvasText";
    document.body.append(probe);
    return [getComputedStyle(el.querySelector("[data-psi-chart-cut]")!).stroke, getComputedStyle(probe).color];
  });
  expect(mark).toBe(text);
});

test("a candle is read by key and by pointer, 60 of them in a tile (D224) @interaction", async ({ page }) => {
  await open(page, "candlestickchart--tile");
  await plot(page).focus();
  await page.keyboard.press("Home");
  await expect(spoken(page)).toHaveText(/^2 Mar 2026(,| at) 08:00 GMT(\+0)?: (Up|Down|Unchanged), Open 1\.\d{5}, High 1\.\d{5}, Low 1\.\d{5}, Close 1\.\d{5}$/);
  await page.keyboard.press("End");
  await expect(spoken(page)).toHaveText(/ 12:55 GMT(\+0)? \(so far\): /);
  await page.keyboard.press("Escape");
  // Over the wick of every candle the tooltip is that candle's, and the next is another.
  const middles = await plot(page).locator("path[data-move]").evaluateAll((all) => all.map((el) => { const r = el.getBoundingClientRect(); return r.left + r.width / 2; }));
  expect(middles).toHaveLength(60);
  const y = (await plot(page).locator("svg").first().boundingBox())!.y + 60;
  for (const [i, time] of [[0, "08:00"], [1, "08:05"], [30, "10:30"], [58, "12:50"], [59, "12:55"]] as const) {
    await page.mouse.move(middles[i]!, y);
    await expect(tip(page)).toContainText(time);
  }
});

test("a new price under a chosen candle is shown and not spoken, and a new step moves the chart (D224) @interaction", async ({ page }) => {
  await open(page, "candlestickchart-live--live");
  await plot(page).focus();
  await page.keyboard.press("End");
  const line = (await spoken(page).textContent())!;
  // WebKit writes GMT+0.
  expect(line).toMatch(/12:55 GMT(\+0)? \(so far\)/);
  const tick = (times: number) => page.evaluate((n) => { for (let i = 0; i < n; i++) window.dispatchEvent(new Event("psi-tick")); }, times);
  const before = await tip(page).textContent();
  await tick(1);
  await expect(tip(page)).not.toHaveText(before!);
  await expect(tip(page)).toContainText("12:55");
  await tick(9);
  await expect(tip(page)).toContainText("13:00");
  await expect(plot(page).locator("path[data-move]")).toHaveCount(60);
  await expect(spoken(page)).toHaveText(line);
});

test("forced colours keep a rise hollow and a fall filled (D224) @interaction", async ({ page }) => {
  await page.emulateMedia({ forcedColors: "active" });
  await open(page, "candlestickchart--shapes");
  const seen = await plot(page).evaluate((el) => {
    const probe = document.createElement("span");
    probe.style.color = "CanvasText";
    document.body.append(probe);
    const ink = getComputedStyle(probe).color;
    return ["up", "down", "same"].map((move) => {
      const { fill, stroke } = getComputedStyle(el.querySelector(`path[data-move="${move}"]`)!);
      return [fill === ink ? "filled" : fill, stroke === ink];
    });
  });
  expect(seen).toEqual([["none", true], ["filled", true], ["none", true]]);
});

test("candles do not touch, and a hollow one is open inside, at every pixel of a tile (D224) @interaction", async ({ page }) => {
  await open(page, "candlestickchart--tile");
  const boxes = await plot(page).locator("path[data-move]").evaluateAll((all) =>
    all.map((el) => { const b = (el as SVGPathElement).getBBox(); const move = (el as SVGPathElement).dataset.move; const stroke = move === "same" ? 0 : 0.5; return { move, l: b.x - stroke, r: b.x + b.width + stroke }; }),
  );
  // The box is without the stroke, which widens a body by half a pixel each side and leaves a dash as long as it is.
  for (let i = 1; i < boxes.length; i++) expect(boxes[i]!.l - boxes[i - 1]!.r).toBeGreaterThanOrEqual(1);
  for (const box of boxes.filter((b) => b.move === "up")) expect(box.r - box.l).toBeGreaterThanOrEqual(3);
});
