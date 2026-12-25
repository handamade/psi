import { test, expect, type Page } from "@playwright/test";
import { chromiumOnly, TOOL } from "./engines";

/** D155 — Psi's looks and wiring on a control Psi did not write. */

const story = (id: string) => `/iframe.html?id=${id}&globals=theme:light`;
const FILE = "components-field--file-input";

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
});

/** A token's computed colour, as the browser serialises it on an element. */
const color = (page: Page, token: string) =>
  page.evaluate((name) => {
    const probe = document.createElement("i");
    probe.style.color = `var(${name})`;
    document.body.append(probe);
    const value = getComputedStyle(probe).color;
    probe.remove();
    return value;
  }, token);

test("a native file input is named by the Field and its trigger, described, invalid and required @interaction", async ({ page }) => {
  chromiumOnly(TOOL.tree);
  await page.goto(story(FILE), { waitUntil: "networkidle" });
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Accessibility.enable");
  const { nodes } = await cdp.send("Accessibility.getFullAXTree");
  const named = nodes.filter((n) => !n.ignored && n.name?.value === "Passport scan Choose a file");
  const invalid = named.filter((n) => n.properties?.find((p) => p.name === "invalid")?.value.value === "true");
  expect(named).toHaveLength(9);
  expect(invalid).toHaveLength(3);
  expect(invalid[0]!.description?.value).toBe("Add a scan.");
  // Chromium exposes a file input as a button, which carries no required property: read the DOM.
  const inputs = page.locator("input[type=file][aria-invalid=true]");
  for (const input of await inputs.all()) {
    await expect(input).toHaveAttribute("required", "");
    await expect(input).not.toHaveAttribute("aria-required");
    await expect(input).not.toHaveAttribute("aria-labelledby");
  }
});

test("the error edge shows on bordered, borderless and filled triggers, and no state changes the height @interaction", async ({ page }) => {
  await page.goto(story(FILE), { waitUntil: "networkidle" });
  const danger = await color(page, "--psi-fg-danger");
  const rest = await color(page, "--psi-border-control");
  const read = await page.locator(".psi-control").evaluateAll((els) =>
    els.map((el) => {
      const cs = getComputedStyle(el);
      return {
        border: cs.borderTopColor,
        opacity: cs.opacity,
        height: (el as HTMLElement).offsetHeight,
        top: el.getBoundingClientRect().top,
      };
    }),
  );
  expect(read.map((r) => r.height)).toEqual(Array(9).fill(32));
  // No label wraps: the three triggers of a row share one top offset.
  for (const row of [0, 3, 6]) {
    expect(read.slice(row, row + 3).map((r) => r.top), `row ${row / 3 + 1} lines up`).toEqual(Array(3).fill(read[row]!.top));
  }
  const clear = "rgba(0, 0, 0, 0)";
  expect(read.map((r) => r.border)).toEqual([rest, danger, rest, clear, danger, clear, clear, danger, clear]);
  expect(read.map((r) => r.opacity)).toEqual(["1", "1", "0.4", "1", "1", "0.4", "1", "1", "0.4"]);
});

test("hover darkens the resting border only: not in error, borderless or disabled @interaction", async ({ page }) => {
  await page.goto(story(FILE), { waitUntil: "networkidle" });
  const danger = await color(page, "--psi-fg-danger");
  const rest = await color(page, "--psi-border-control");
  const hover = await color(page, "--psi-border-control-hover");
  const boxes = page.locator(".psi-control");
  for (const [i, want] of [[0, hover], [1, danger], [2, rest], [3, "rgba(0, 0, 0, 0)"], [4, danger]] as const) {
    await boxes.nth(i).hover({ force: true });
    await expect(boxes.nth(i)).toHaveCSS("border-top-color", want);
  }
});

test("the trigger draws the ring on keyboard focus, in place of the error edge @interaction", async ({ page }) => {
  await page.goto(story(FILE), { waitUntil: "networkidle" });
  const focus = await color(page, "--psi-border-focus");
  await page.keyboard.press("Tab");
  await page.keyboard.press("Tab");
  const box = page.locator(".psi-control").nth(1);
  await expect(box.locator("input")).toBeFocused();
  await expect(box).toHaveCSS("outline-style", "solid");
  await expect(box).toHaveCSS("outline-width", "2px");
  await expect(box).toHaveCSS("outline-color", focus);
  await expect(box).toHaveCSS("border-top-color", "rgba(0, 0, 0, 0)");
});

test("a button inside the box does not ring the box @interaction", async ({ page }) => {
  await page.goto(story("components-field--control-box"), { waitUntil: "networkidle" });
  const box = page.locator(".psi-control");
  await page.keyboard.press("Tab");
  await expect(box.locator("input")).toBeFocused();
  await expect(box).toHaveCSS("outline-style", "solid");
  await page.keyboard.press("Tab");
  await expect(box.getByRole("button")).toBeFocused();
  await expect(box).toHaveCSS("outline-style", "none");
});
