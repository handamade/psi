import { test, expect, type Page, type TestInfo } from "@playwright/test";
import { writeFile } from "node:fs/promises";
import { chromiumOnly, TOOL } from "./engines";

/** D158 — a file field whose native input covers the box. */

const story = (id: string) => `/iframe.html?id=components-fileinput--${id}&globals=theme:light`;
const card = (page: Page) => page.getByLabel("Card file");

/** A real drop: the browser fires `input` and `change` itself, as a script cannot. */
async function drop(page: Page, info: TestInfo, name: string) {
  const path = info.outputPath(name);
  await writeFile(path, "a");
  const box = (await card(page).boundingBox())!;
  const cdp = await page.context().newCDPSession(page);
  for (const type of ["dragEnter", "dragOver", "drop"] as const) {
    await cdp.send("Input.dispatchDragEvent", {
      type, x: box.x + 200, y: box.y + box.height / 2,
      data: { items: [], files: [path], dragOperationsMask: 1 },
    });
  }
}

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
});

test("the picker opens from both ends of the box, by Enter and by Space @interaction", async ({ page }) => {
  // Playwright intercepts file choosers only while a `filechooser` listener
  // exists, and turns that on and off asynchronously. `waitForEvent` alone adds
  // its listener just before each click and drops it after, so on a slow runner
  // a click could reach Chromium before interception did: the chooser was
  // cancelled unseen and the wait timed out (twice in CI; 26 of 40 runs at a 20x
  // CPU throttle, 0 of 40 with this listener). A standing listener keeps it on.
  page.on("filechooser", () => {});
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
  chromiumOnly(TOOL.tree);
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
  chromiumOnly(TOOL.drop);
  await page.goto(story("in-field"), { waitUntil: "networkidle" });
  await drop(page, info, "dropped.csv");
  await expect(page.getByText("dropped.csv")).toBeVisible();
});

test("a controlled field keeps a dropped file when its form renders on input @interaction", async ({ page }, info) => {
  chromiumOnly(TOOL.drop);
  await page.goto(story("in-form-that-tracks-changes"), { waitUntil: "networkidle" });
  await drop(page, info, "dropped.csv");
  await expect(page.getByText("Not saved")).toBeVisible();
  await expect(page.getByText("dropped.csv")).toBeVisible();
  expect(await card(page).evaluate((el: HTMLInputElement) => el.files!.length)).toBe(1);
});

test("a saved file's name reaches the accessibility tree as the description @interaction", async ({ page }) => {
  chromiumOnly(TOOL.tree);
  await page.goto(story("in-field"), { waitUntil: "networkidle" });
  const cdp = await page.context().newCDPSession(page);
  const { nodes } = await cdp.send("Accessibility.getFullAXTree");
  const saved = nodes.find((n) => n.name?.value === "Saved file Change");
  expect(saved?.description?.value).toBe("cards-november.csv");
});

test("it is as tall as an Input, and shows Input's border, hover, error, focus and disabled looks @interaction", async ({ page }) => {
  await page.goto(story("in-field"), { waitUntil: "networkidle" });
  const box = card(page).locator("..");
  const input = page.getByLabel("Batch name");
  // Two frames, so a transition has ended, however short.
  const look = async (el: Element) => {
    for (let i = 0; i < 2; i++) await new Promise(requestAnimationFrame);
    await Promise.all(el.getAnimations().map((a) => a.finished));
    const { borderTopColor, outlineColor, outlineWidth, outlineOffset, opacity } = getComputedStyle(el);
    return { height: el.getBoundingClientRect().height, borderTopColor, outlineColor, outlineWidth, outlineOffset, opacity };
  };
  const rest = await box.evaluate(look);
  expect(rest).toEqual(await input.evaluate(look));
  await box.hover();
  const hovered = await box.evaluate(look);
  expect(hovered.borderTopColor).not.toBe(rest.borderTopColor);
  await input.hover();
  expect(hovered).toEqual(await input.evaluate(look));
  await page.mouse.move(0, 0);
  await input.focus();
  await page.keyboard.press("Tab");
  await expect(card(page)).toBeFocused();
  const focused = await box.evaluate(look);
  expect(focused).toMatchObject({ borderTopColor: "rgba(0, 0, 0, 0)", outlineWidth: "2px" });
  await page.keyboard.press("Shift+Tab");
  expect(focused).toEqual(await input.evaluate(look));

  await page.goto(story("states"), { waitUntil: "networkidle" });
  const danger = await page.evaluate(() => {
    const probe = document.createElement("i");
    probe.style.color = "var(--psi-fg-danger)";
    document.body.append(probe);
    return getComputedStyle(probe).color;
  });
  const inError = page.getByLabel("In error").locator("..");
  await expect(inError).toHaveCSS("border-top-color", danger);
  await inError.hover();
  await expect(inError).toHaveCSS("border-top-color", danger);
  await page.keyboard.press("Tab");
  await expect(page.getByLabel("In error")).toBeFocused();
  await expect(inError).toHaveCSS("border-top-color", "rgba(0, 0, 0, 0)");
  await expect(inError).toHaveCSS("outline-style", "solid");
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
