import { test, expect } from "@playwright/test";
import type { Locator } from "@playwright/test";

/** D218: a group beside its label, which D115 measured on a bare page and in two
 * browsers. Its label stands on the first option's line, and in a stack every
 * control starts at the same place. A `fieldset` did neither in every browser. */

const box = (el: Locator) =>
  el.evaluate((e) => {
    const r = e.getBoundingClientRect();
    return { left: r.left, right: r.right, middle: (r.top + r.bottom) / 2 };
  });

test("a group's label stands on its first option's line, in a stack and on its own @interaction", async ({ page }) => {
  await page.goto("/iframe.html?id=components-fieldstack--side-label-groups&globals=theme:light", { waitUntil: "networkidle" });
  const groups = page.locator("#storybook-root [data-psi-field]:has(input[type=checkbox], input[type=radio])");
  await expect(groups).toHaveCount(3);
  for (const group of await groups.all()) {
    const label = group.locator(":scope > [id$='-label']");
    const name = await label.textContent();
    const [l, first] = [await box(label), await box(group.locator("label").first())];
    expect.soft(Math.abs(l.middle - first.middle), name!).toBeLessThanOrEqual(2);
    expect.soft(l.right, name!).toBeLessThan(first.left);
  }
});

test("in a stack an input and both kinds of group start at one line @interaction", async ({ page }) => {
  await page.goto("/iframe.html?id=components-fieldstack--side-label-groups&globals=theme:light", { waitUntil: "networkidle" });
  const parts = page.locator("#storybook-root [data-in-stack] > :not([id$='-label'], [data-psi-field-error])");
  const lefts = await Promise.all((await parts.all()).map(async (part) => (await box(part)).left));
  expect(lefts).toHaveLength(3);
  for (const left of lefts) expect(left).toBeCloseTo(lefts[0]!, 1);
});
