import { test, expect } from "@playwright/test";
import type { Locator, Page } from "@playwright/test";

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

test("a click 10px from the icon's centre still reaches the button @interaction", async ({ page }) => {
  await page.goto(STORY, { waitUntil: "networkidle" });
  const box = (await page.locator("[data-psi-tag-dismiss]").first().boundingBox())!;
  expect(box.width).toBe(12);
  const hit = await page.evaluate(
    ([x, y]) => (document.elementFromPoint(x, y) as HTMLElement | null)?.hasAttribute("data-psi-tag-dismiss") ?? false,
    [box.x + box.width / 2 + 10, box.y + box.height / 2] as const,
  );
  expect(hit).toBe(true);
});
