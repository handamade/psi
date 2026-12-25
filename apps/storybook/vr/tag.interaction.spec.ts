import { test, expect } from "@playwright/test";
import type { Locator, Page } from "@playwright/test";
import { chromiumOnly, TOOL } from "./engines";

/** D153 — Tag's dismiss button in a real browser: its computed accessible
 * name, where focus goes after a keyboard dismissal, and the 24px hit area.
 * No screenshots, so it passes on macOS as well as CI. */

const STORY = "/iframe.html?id=components-tag--filter-group&globals=theme:light";

/** Chrome's computed accessible name for the element the locator resolves to.
 * Addressed by the element's own id, which React's useId gives every dismiss button. */
async function axName(page: Page, target: Locator): Promise<string> {
  const id = await target.getAttribute("id");
  expect(id, "the dismiss button needs an id to be addressed over CDP").toBeTruthy();
  const cdp = await page.context().newCDPSession(page);
  const { root } = await cdp.send("DOM.getDocument");
  const { nodeId } = await cdp.send("DOM.querySelector", {
    nodeId: root.nodeId,
    selector: `#${await page.evaluate((v) => CSS.escape(v), id!)}`,
  });
  const { nodes } = await cdp.send("Accessibility.getPartialAXTree", { nodeId, fetchRelatives: false });
  return String(nodes[0]?.name?.value ?? "");
}

test("the dismiss button's computed name is Remove plus the tag's text @interaction", async ({ page }) => {
  chromiumOnly(TOOL.tree);
  await page.goto(STORY, { waitUntil: "networkidle" });
  expect(await axName(page, page.locator("[data-psi-tag-dismiss]").first())).toBe("Remove Berlin");
});

test("Enter on a focused dismiss moves focus to the tag now in its place @interaction", async ({ page }) => {
  await page.goto(STORY, { waitUntil: "networkidle" });
  await page.locator("[data-psi-tag-dismiss]").nth(1).focus();
  await page.keyboard.press("Enter");
  await expect(page.locator("[data-psi-tag]")).toHaveCount(2);
  await expect(page.locator("[data-psi-tag-dismiss]").nth(1)).toBeFocused();
  expect(await page.evaluate(() => document.activeElement?.closest("[data-psi-tag]")?.textContent)).toBe("Rome");
});

/** The dismiss target's box, from the pseudo-element's computed style. */
const target = (button: Locator) =>
  button.evaluate((el) => {
    const b = el.getBoundingClientRect();
    const tag = el.closest("[data-psi-tag]")!.getBoundingClientRect();
    const s = getComputedStyle(el, "::before");
    const right = b.right - parseFloat(s.right);
    return { right, left: right - parseFloat(s.width), width: parseFloat(s.width), height: parseFloat(s.height), tagRight: tag.right, iconMiddle: b.top + b.height / 2 };
  });

test("the dismiss target is 24px and ends at the tag's edge (D173) @interaction", async ({ page }) => {
  await page.goto(STORY, { waitUntil: "networkidle" });
  const button = page.locator("[data-psi-tag-dismiss]").first();
  expect((await button.boundingBox())!.width).toBe(12);
  const box = await target(button);
  expect(box.width).toBe(24);
  expect(box.height).toBe(24);
  expect(box.right).toBeCloseTo(box.tagRight, 1);
  const hits = await page.evaluate(
    (points) => points.map(([x, y]) => (document.elementFromPoint(x, y) as HTMLElement | null)?.hasAttribute("data-psi-tag-dismiss") ?? false),
    [
      [box.right - 1, box.iconMiddle],
      [box.left + 1, box.iconMiddle],
      [box.right + 1, box.iconMiddle],
    ] as const,
  );
  expect(hits).toEqual([true, true, false]);
});

test("the dismiss target ends at the tag's edge right to left too (D173) @interaction", async ({ page }) => {
  await page.goto(STORY, { waitUntil: "networkidle" });
  await page.evaluate(() => (document.documentElement.dir = "rtl"));
  const hits = await page.locator("[data-psi-tag-dismiss]").first().evaluate((el) => {
    const tag = el.closest("[data-psi-tag]")!.getBoundingClientRect();
    const y = tag.top + tag.height / 2;
    return [tag.left + 1, tag.left + 23, tag.left - 1].map((x) => document.elementFromPoint(x, y) === el);
  });
  expect(hits).toEqual([true, true, false]);
});

test("a dismissible tag gives an overflow: auto container no scrollbar (D173) @interaction", async ({ page }) => {
  await page.goto(STORY, { waitUntil: "networkidle" });
  const overflow = await page.locator("[data-psi-tag]").first().evaluate((el) => {
    const box = document.createElement("div");
    box.style.cssText = "display: inline-flex; overflow: auto";
    box.append(el.cloneNode(true));
    document.body.append(box);
    return [box.scrollWidth - box.clientWidth, box.scrollHeight - box.clientHeight];
  });
  expect(overflow).toEqual([0, 0]);
});
