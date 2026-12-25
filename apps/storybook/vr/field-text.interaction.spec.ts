import { test, expect } from "@playwright/test";
import type { Page } from "@playwright/test";
import { chromiumOnly, TOOL } from "./engines";

/** D175 — the error's always-mounted live region, the toolbar control width, and a Field inside a wrapper. jsdom does
 * no layout and has no accessibility tree, so they are checked here, in Chromium. */

const story = (id: string) => `/iframe.html?id=${id}&globals=theme:light`;

const box = async (page: Page, selector: string) => (await page.locator(selector).first().boundingBox())!;

test("an empty error line is in Chromium's tree as a polite live region @interaction", async ({ page }) => {
  chromiumOnly(TOOL.tree);
  await page.goto(story("components-fieldstack--text-to-read"), { waitUntil: "networkidle" });
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("DOM.enable");
  await cdp.send("Accessibility.enable");
  const { root } = await cdp.send("DOM.getDocument");
  const { nodeId } = await cdp.send("DOM.querySelector", {
    nodeId: root.nodeId,
    selector: "#storybook-root [data-psi-field-error]:empty",
  });
  const { nodes } = await cdp.send("Accessibility.getPartialAXTree", { nodeId, fetchRelatives: false });
  expect(nodes[0]!.ignored).toBe(false);
  expect(nodes[0]!.properties?.find((p) => p.name === "live")?.value.value).toBe("polite");
});

test("an empty error line takes no room and an error takes the description's place @interaction", async ({ page }) => {
  await page.goto(story("components-fieldstack--text-to-read"), { waitUntil: "networkidle" });
  // Firefox calls the network idle before Storybook has drawn the story.
  await expect(page.locator("#storybook-root [data-psi-field]")).toHaveCount(5);
  const rows = await page.locator("#storybook-root [data-psi-field]").evaluateAll((fields) =>
    fields.map((f) => ({
      field: f.getBoundingClientRect().bottom,
      message: f.querySelector(":scope > p, :scope > [data-psi-field-error]:not(:empty)")!.getBoundingClientRect().bottom,
    })),
  );
  expect(rows).toHaveLength(5);
  for (const r of rows) expect(r.field).toBeCloseTo(r.message, 1);
});

test('controlWidth="toolbar" and a .psi-control in a Toolbar are both 200px wide @interaction', async ({ page }) => {
  await page.goto(story("components-field--toolbar-width"), { waitUntil: "networkidle" });
  const outside = await box(page, "#storybook-root [data-control-width=toolbar] > select");
  const own = await box(page, "#storybook-root [role=group] .psi-control");
  const select = await box(page, "#storybook-root [role=group] select");
  for (const b of [outside, own, select]) expect(b.width).toBeCloseTo(200, 0);
});

test("a Field inside a wrapper keeps its own columns, and its 480 control shrinks @interaction", async ({ page }) => {
  await page.goto(story("components-fieldstack--wrapped-field"), { waitUntil: "networkidle" });
  const wrapper = await box(page, "[data-testid=wrapper]");
  const label = await box(page, "[data-testid=wrapper] label");
  const input = await box(page, "[data-testid=wrapper] input");
  expect(input.x).toBeGreaterThan(label.x + label.width);
  expect(input.width).toBeLessThan(480);
  expect(input.x + input.width).toBeCloseTo(wrapper.x + wrapper.width, 0);
});

test("a softLimit textarea says it is over once typing pauses, and not before the user types @interaction", async ({ page }) => {
  await page.goto(story("components-textarea--soft-limit"), { waitUntil: "networkidle" });
  const status = page.locator("#storybook-root [data-psi-textarea-status]").first();
  await expect(status).toBeEmpty();
  await page.locator("#storybook-root textarea").first().press("End");
  await page.keyboard.type("!");
  await expect(status).toHaveText(/over the limit of 40/);
});
