import { test, expect } from "@playwright/test";
import type { Page } from "@playwright/test";

/** D218: a table's rounded corners as each browser draws them. A computed radius
 * says nothing about a square cell painted over the frame's curve, so this gives
 * every cell a colour and reads the pixels. */

const pixels = async (page: Page, clip: { x: number; y: number; width: number; height: number }) => {
  const png = (await page.screenshot({ clip })).toString("base64");
  return page.evaluate(async (data) => {
    const img = new Image();
    img.src = `data:image/png;base64,${data}`;
    await img.decode();
    const c = document.createElement("canvas");
    [c.width, c.height] = [img.width, img.height];
    const ctx = c.getContext("2d")!;
    ctx.drawImage(img, 0, 0);
    const d = ctx.getImageData(0, 0, img.width, img.height).data;
    return Array.from({ length: d.length / 4 }, (_, i) => [d[4 * i]!, d[4 * i + 1]!, d[4 * i + 2]!].join());
  }, png);
};

const FILL = "200,0,0";

/** The colours in one corner of `selector`: well outside its curve, on it or outside, and inside. */
const corner = async (page: Page, selector: string, end: boolean, bottom: boolean) => {
  const at = await page.locator(selector).first().evaluate((el, [right, low]) => {
    const r = el.getBoundingClientRect();
    const radius = parseFloat(getComputedStyle(el).borderTopLeftRadius);
    return { x: right ? r.right - radius : r.left, y: low ? r.bottom - radius : r.top, radius };
  }, [end, bottom] as const);
  // On whole pixels, or every edge would be a blend.
  expect([at.x, at.y, at.radius].map((n) => n % 1)).toEqual([0, 0, 0]);
  expect(at.radius).toBeGreaterThanOrEqual(4);
  const px = await pixels(page, { x: at.x, y: at.y, width: at.radius, height: at.radius });
  const colours = (keep: (distance: number) => boolean) => [
    ...new Set(
      px.filter((_, i) => {
        const [x, y] = [(i % at.radius) + 0.5, Math.floor(i / at.radius) + 0.5];
        return keep(Math.hypot(end ? x : at.radius - x, bottom ? y : at.radius - y));
      }),
    ),
  ];
  return {
    outside: colours((d) => d > at.radius + 0.75),
    curve: colours((d) => d > at.radius - 0.5),
    inside: colours((d) => d < at.radius - 2.5),
  };
};

for (const theme of ["light", "ember"]) {
  for (const [name, story, frame] of [
    ["a bare table", "size-40", "#storybook-root table"],
    ["a table in a container", "in-container", '#storybook-root [role="region"]'],
  ] as const) {
    test(`${name} keeps its cells inside its rounded corners in ${theme} @interaction`, async ({ page }) => {
      await page.goto(`/iframe.html?id=data-table--${story}&globals=theme:${theme}`, { waitUntil: "networkidle" });
      const [behind] = await pixels(page, { x: 1, y: 1, width: 1, height: 1 });
      // A cell has no colour of its own until its row is hovered or picked, or its header sticks.
      await page.addStyleTag({ content: `#storybook-root :is(th, td) { background: rgb(${FILL}) !important; transition: none !important }` });
      for (const [where, end, bottom] of [
        ["top left", false, false],
        ["top right", true, false],
        ["bottom left", false, true],
        ["bottom right", true, true],
      ] as const) {
        const { outside, curve, inside } = await corner(page, frame, end, bottom);
        expect.soft(outside, `${where}, outside the curve: only the page`).toEqual([behind]);
        expect.soft(curve, `${where}: the cell does not cover the curve`).not.toContain(FILL);
        expect.soft(inside, `${where}: the cell is there`).toContain(FILL);
      }
    });
  }
}
