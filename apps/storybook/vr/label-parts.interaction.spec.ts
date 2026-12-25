import { test, expect } from "@playwright/test";
import type { Page } from "@playwright/test";

/** D213 — a count after a Segment's label and an icon before a BreadcrumbItem's
 * name: the text is cut and they are not, which only a layout can show. */

const open = (page: Page, id: string, theme = "light") =>
  page.goto(`/iframe.html?id=components-${id}&globals=theme:${theme}`, { waitUntil: "networkidle" });

test("a narrow control cuts the label and not the count, and says both @interaction", async ({ page }) => {
  await open(page, "segmentedcontrol--with-counts");
  const segment = page.getByRole("radiogroup", { name: "Status, narrow" }).getByRole("radio", { name: "Blocked by review 4" });
  const cut = await segment.evaluate((el) => {
    const [label, count] = [...el.children] as HTMLElement[];
    const box = el.getBoundingClientRect();
    const r = count!.getBoundingClientRect();
    return {
      label: label!.scrollWidth > label!.clientWidth,
      count: count!.scrollWidth <= count!.clientWidth && r.right <= box.right && r.left >= label!.getBoundingClientRect().right,
      height: box.height,
    };
  });
  expect(cut).toMatchObject({ label: true, count: true });
  // Something is left of every label, a short one's too.
  const labels = await page.getByRole("radiogroup", { name: "Status, narrow" }).getByRole("radio").evaluateAll((all) =>
    all.map((el) => el.firstElementChild!.getBoundingClientRect().width));
  expect(Math.min(...labels)).toBeGreaterThan(12);
  const plain = await page.getByRole("radiogroup", { name: "Status", exact: true }).getByRole("radio").first().boundingBox();
  expect(cut.height).toBe(plain!.height);
  await expect(page.getByRole("combobox").locator("option")).toHaveText(["All 999+", "Blocked by review 4", "Closed 0"]);
});

test("a control with counts is as high as one without @interaction", async ({ page }) => {
  await open(page, "segmentedcontrol--setting");
  const plain = await page.getByRole("radiogroup").boundingBox();
  await open(page, "segmentedcontrol--with-counts");
  expect((await page.getByRole("radiogroup").first().boundingBox())!.height).toBe(plain!.height);
});

test("in forced colours a selected segment's count is as readable as its label @interaction", async ({ page }) => {
  await page.emulateMedia({ forcedColors: "active" });
  await open(page, "segmentedcontrol--with-counts");
  for (const name of ["All 999+", "Blocked by review 4"]) {
    const segment = page.getByRole("radiogroup", { name: "Status", exact: true }).getByRole("radio", { name });
    await segment.click();
    const css = await segment.evaluate((el) => {
      const pill = getComputedStyle(el.children[1]!.firstElementChild!);
      return { same: pill.color === getComputedStyle(el).color, background: pill.backgroundColor };
    });
    expect(css, name).toEqual({ same: true, background: "rgba(0, 0, 0, 0)" });
  }
});

test("a path with icons keeps its row and its height, and cuts the name @interaction", async ({ page }) => {
  await open(page, "breadcrumb--with-icons");
  await expect(page.locator("[data-measured]").first()).toBeVisible();
  const read = (index: number) =>
    page.getByRole("navigation").nth(index).locator("[aria-current]").evaluate((el) => {
      const [icon, name] = [...el.children] as HTMLElement[];
      const svg = icon!.querySelector("svg")!.getBoundingClientRect();
      return {
        icon: [svg.width, svg.height],
        gap: name!.getBoundingClientRect().left - svg.right,
        cut: name!.scrollWidth > name!.clientWidth,
        over: el.closest("nav")!.scrollWidth - el.closest("nav")!.clientWidth,
        height: Math.round(el.getBoundingClientRect().height),
      };
    });
  expect(await read(0)).toEqual({ icon: [16, 16], gap: 4, cut: false, over: 0, height: 24 });
  expect(await read(1)).toEqual({ icon: [16, 16], gap: 4, cut: true, over: 0, height: 24 });
});
