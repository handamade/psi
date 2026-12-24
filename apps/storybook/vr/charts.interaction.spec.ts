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
  await expect(spoken(page)).toHaveText(/^2 Mar 2026, 09:00: EUR\/USD 1\.\d{5}$/);
  await page.keyboard.press("ArrowRight");
  await expect(spoken(page)).toHaveText(/^2 Mar 2026, 09:01: /);
  await page.keyboard.press("End");
  await expect(spoken(page)).toHaveText(/^2 Mar 2026, 10:29: /);
  await expect(tip(page)).toContainText("10:29");
  await page.keyboard.press("Escape");
  await expect(tip(page)).toBeHidden();
  await expect(plot(page)).toBeFocused();
});

for (const id of ["linechart--intraday", "linechart--several-days"]) {
  test(`the time labels stand apart and inside the chart, ${id} @interaction`, async ({ page }) => {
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
  expect(line).toMatch(/^2 Mar 2026, 09:00: EUR\/USD 1\.08/);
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

for (const density of ["default", "compact"]) {
  test(`a server-drawn chart of a fixed width does not move when React takes over, ${density} (D207) @interaction`, async ({ page }) => {
    await page.goto("/iframe.html?id=charts-linechart--server-drawn&globals=theme:light", { waitUntil: "networkidle" });
    await page.evaluate((density) => document.getElementById("storybook-root")!.setAttribute("data-psi-density", density), density);
    const at = (await page.locator("figure svg[width='480']").boundingBox())!;
    const shot = async () => (await page.screenshot({ clip: at })).toString("base64");
    const blank = await page.evaluate(async () => {
      const svg = document.querySelector<SVGElement>("figure svg[width='480']")!;
      svg.style.visibility = "hidden";
      await new Promise((done) => requestAnimationFrame(done));
      return true;
    }) && await shot();
    await page.evaluate(() => (document.querySelector<SVGElement>("figure svg[width='480']")!.style.visibility = ""));
    const before = await shot();
    await page.evaluate(() => window.dispatchEvent(new Event("psi-hydrate")));
    await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
    // React has taken over: the plot answers a key.
    await page.locator("figure [role=group]").focus();
    await page.keyboard.press("ArrowRight");
    await expect(page.locator("[data-psi-chart-layout] ~ [role=tooltip], [popover]").first()).toBeAttached();
    await page.keyboard.press("Escape");
    await page.locator("figure [role=group]").blur();
    const after = await shot();
    expect(after).not.toBe(blank);
    // Drawn where it stays, or, where the layout is not the default one, not yet drawn.
    expect(before).toBe(density === "default" ? after : blank);
  });
}

test("a server-drawn chart that no React takes over shows by itself, where the layout is not the default one (D207) @interaction", async ({ page }) => {
  await page.goto("/iframe.html?id=charts-linechart--server-drawn&globals=theme:light", { waitUntil: "networkidle" });
  const clips = await page.evaluate(() => {
    document.getElementById("storybook-root")!.setAttribute("data-psi-density", "compact");
    const svg = document.querySelector("figure svg[width='480']")!;
    const before = getComputedStyle(svg).clipPath;
    for (const wait of svg.getAnimations()) wait.finish();
    return [before, getComputedStyle(svg).clipPath];
  });
  expect(clips[0]).toMatch(/^inset\(\d{4,}/);
  expect(clips[1]).toBe("none");
});
