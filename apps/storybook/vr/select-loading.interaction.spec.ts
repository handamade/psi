import { test, expect } from "@playwright/test";
import type { Page } from "@playwright/test";

/** D156 — Select's loading option in a real browser: jsdom's select is not the
 * platform's. No screenshots, so it passes on macOS as well as CI. */

const story = (id: string) => `/iframe.html?id=components-select--${id}&globals=theme:light`;

const read = (page: Page) =>
  page.locator("select").evaluate((select: HTMLSelectElement) => ({
    shown: select.selectedOptions[0]?.text,
    value: select.value,
    submitted: select.form ? new FormData(select.form).get(select.name) : null,
  }));

test("an uncontrolled default is submitted while its option loads, then selected @interaction", async ({ page }) => {
  await page.goto(story("loading-with-a-held-value"), { waitUntil: "networkidle" });
  expect(await read(page)).toEqual({ shown: "Loading…", value: "pro", submitted: "pro" });
  await page.getByRole("button", { name: "Toggle loading" }).click();
  expect(await read(page)).toEqual({ shown: "Pro", value: "pro", submitted: "pro" });
});

test("a first load reads Loading… with an empty value, enabled, in the status colour @interaction", async ({ page }) => {
  await page.goto(story("loading"), { waitUntil: "networkidle" });
  const select = page.locator("select");
  expect(await read(page)).toMatchObject({ shown: "Loading…", value: "" });
  await expect(select).toBeEnabled();
  const [color, status] = await select.evaluate((el) => {
    const probe = document.createElement("span");
    probe.style.color = "var(--psi-select-status-fg)";
    el.parentElement!.append(probe);
    const colors = [getComputedStyle(el).color, getComputedStyle(probe).color];
    probe.remove();
    return colors;
  });
  expect(color).toBe(status);
});

test("a refetch keeps the value, above a disabled Loading… row @interaction", async ({ page }) => {
  await page.goto(story("refetching"), { waitUntil: "networkidle" });
  expect(await read(page)).toMatchObject({ shown: "Pro", value: "pro" });
  const first = page.locator("option").first();
  await expect(first).toHaveText("Loading…");
  await expect(first).toBeDisabled();
});

test("the live region takes no room in a Field @interaction", async ({ page }) => {
  await page.goto(story("loading-in-a-field"), { waitUntil: "networkidle" });
  const heights = await page.locator("[data-psi-field]").evaluate((field) => {
    const before = field.getBoundingClientRect().height;
    field.querySelector("[data-psi-select-status]")!.remove();
    return [before, field.getBoundingClientRect().height];
  });
  expect(heights[0]).toBe(heights[1]);
});

test("the live region is 1px wide @interaction", async ({ page }) => {
  await page.goto(story("loading-in-a-field"), { waitUntil: "networkidle" });
  const width = await page
    .locator("[data-psi-select-status]")
    .evaluate((el) => el.getBoundingClientRect().width);
  expect(width).toBe(1);
});
