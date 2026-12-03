import { test, expect, type Page } from "@playwright/test";

/** D158 — a file field whose native input covers the box. */

const story = (id: string) => `/iframe.html?id=components-fileinput--${id}&globals=theme:light`;
const card = (page: Page) => page.getByLabel("Card file");

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
});

test("the picker opens from both ends of the box, by Enter and by Space @interaction", async ({ page }) => {
  await page.goto(story("in-field"), { waitUntil: "networkidle" });
  const box = (await card(page).boundingBox())!;
  for (const x of [box.x + 8, box.x + box.width - 8]) {
    const chooser = page.waitForEvent("filechooser");
    await page.mouse.click(x, box.y + box.height / 2);
    await chooser;
  }
  for (const key of ["Enter", "Space"]) {
    const chooser = page.waitForEvent("filechooser");
    await card(page).press(key);
    await chooser;
  }
});

test("the name is the Field's label and the segment, and the value is the file @interaction", async ({ page }) => {
  await page.goto(story("in-field"), { waitUntil: "networkidle" });
  const cdp = await page.context().newCDPSession(page);
  const read = async () => {
    const { nodes } = await cdp.send("Accessibility.getFullAXTree");
    return nodes.filter((n) => !n.ignored && n.role?.value === "button").map((n) => [n.name?.value, n.value?.value]);
  };
  expect(await read()).toContainEqual(["Card file Choose a file", "No file chosen"]);
  await card(page).setInputFiles({ name: "cards.csv", mimeType: "text/csv", buffer: Buffer.from("a") });
  expect(await read()).toContainEqual(["Card file Change", "cards.csv"]);
});

test("a dropped file is taken and named in the box @interaction", async ({ page }, info) => {
  await page.goto(story("in-field"), { waitUntil: "networkidle" });
  const path = info.outputPath("dropped.csv");
  await (await import("node:fs/promises")).writeFile(path, "a");
  const box = (await card(page).boundingBox())!;
  const cdp = await page.context().newCDPSession(page);
  for (const type of ["dragEnter", "dragOver", "drop"] as const) {
    await cdp.send("Input.dispatchDragEvent", {
      type, x: box.x + 200, y: box.y + box.height / 2,
      data: { items: [], files: [path], dragOperationsMask: 1 },
    });
  }
  await expect(page.getByText("dropped.csv")).toBeVisible();
});

test("it is as tall as an Input, and shows Input's border, error, focus and disabled looks @interaction", async ({ page }) => {
  await page.goto(story("in-field"), { waitUntil: "networkidle" });
  const box = card(page).locator("..");
  const input = page.getByLabel("Batch name");
  const look = (el: Element) => {
    const { borderTopColor, outlineColor, outlineWidth, outlineOffset, opacity } = getComputedStyle(el);
    return { height: el.getBoundingClientRect().height, borderTopColor, outlineColor, outlineWidth, outlineOffset, opacity };
  };
  expect(await box.evaluate(look)).toEqual(await input.evaluate(look));
  await input.focus();
  await page.keyboard.press("Tab");
  await expect(card(page)).toBeFocused();
  const focused = await box.evaluate(look);
  await page.keyboard.press("Shift+Tab");
  expect(focused).toEqual(await input.evaluate(look));

  await page.goto(story("states"), { waitUntil: "networkidle" });
  const danger = await page.evaluate(() => {
    const probe = document.createElement("i");
    probe.style.color = "var(--psi-fg-danger)";
    document.body.append(probe);
    return getComputedStyle(probe).color;
  });
  await expect(page.getByLabel("In error").locator("..")).toHaveCSS("border-top-color", danger);
  await expect(page.getByLabel("Disabled", { exact: true }).locator("..")).toHaveCSS("opacity", "0.4");
});

test("a picker's cancel event inside a Dialog leaves it open @interaction", async ({ page }) => {
  await page.goto(story("in-dialog"), { waitUntil: "networkidle" });
  await card(page).evaluate((el) => el.dispatchEvent(new Event("cancel", { bubbles: true })));
  await page.waitForTimeout(100);
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toBeHidden();
});
