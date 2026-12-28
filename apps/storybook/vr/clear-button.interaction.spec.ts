import { test, expect } from "@playwright/test";
import type { Locator, Page } from "@playwright/test";
import { buildThemeCss } from "@handamade/psi-tokens/theme";
import { defaultPalette, defaultSlots } from "../../../packages/tokens/dist/palettes/default.js";
import { notIn, NO_FORCED_COLOURS } from "./engines";

/** D239: a theme that clears a button's ground still shows a ground under the
 * pointer and pressed, in the label's own colour. The theme is built as an app
 * builds one, and the buttons are the stories'. No screenshots. */

test.describe.configure({ mode: "parallel" });

/** In the stories that have a row of every variant. */
const PLAIN = ["accent", "accent-subtle", "neutral", "neutral-subtle", "danger", "danger-subtle"];
const SIDES = ["buy", "sell"];
const themes = Object.fromEntries((["light", "dark"] as const).map((base) => [base, buildThemeCss("clear", {
  base, palette: defaultPalette, slots: defaultSlots,
  componentOverrides: {
    ...Object.fromEntries([...PLAIN, ...SIDES].map((variant) => [`button-${variant}-bg`, "var(--psi-transparent)"])),
    "button-accent-fg": "var(--psi-fg-accent)",
    "button-outline-fg-hover": "var(--psi-fg-on-accent)",
    "button-danger-fg": "var(--psi-fg-danger)",
  },
}).css]));

async function open(page: Page, story: string, base: "light" | "dark" = "light") {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(`/iframe.html?id=components-${story}&globals=theme:${base}`, { waitUntil: "networkidle" });
  await page.addStyleTag({ content: themes[base]! });
  await page.evaluate(() => {
    for (const el of [document.documentElement, ...document.querySelectorAll("[data-psi-theme]")]) el.setAttribute("data-psi-theme", "clear");
  });
}

/** The ground the browser has, and the label's contrast on it over the page,
 * once the fade is over: with reduced motion it still takes a frame. */
const read = (target: Locator) => target.evaluate(async (el) => {
  await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
  const rgba = (colour: string, over?: string) => {
    const ctx = document.createElement("canvas").getContext("2d", { willReadFrequently: true })!;
    for (const c of over ? [over, colour] : [colour]) { ctx.fillStyle = c; ctx.fillRect(0, 0, 1, 1); }
    return [...ctx.getImageData(0, 0, 1, 1).data];
  };
  const lum = (c: number[]) => {
    const [r, g, b] = c.slice(0, 3).map((v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
  };
  const style = getComputedStyle(el);
  const probe = el.appendChild(document.createElement("i"));
  probe.style.color = "var(--psi-bg-primary)";
  const paper = getComputedStyle(probe).color;
  probe.remove();
  const [hi, lo] = [lum(rgba(style.color)), lum(rgba(style.backgroundColor, paper))].sort((a, b) => b - a);
  return { ground: style.backgroundColor, alpha: rgba(style.backgroundColor)[3]! / 255, contrast: (hi! + 0.05) / (lo! + 0.05) };
});

for (const base of ["light", "dark"] as const) {
  test(`${base}: every cleared variant has a ground under the pointer, and a stronger one pressed @interaction`, async ({ page }) => {
    for (const variant of [...PLAIN, ...SIDES]) {
      if (variant === PLAIN[0]) await open(page, "button--busy", base);
      if (variant === SIDES[0]) await open(page, "button--buy-and-sell", base);
      const button = page.locator(`#storybook-root [data-variant="${variant}"]:enabled`).first();
      await page.mouse.move(0, 0);
      expect((await read(button)).alpha, `${variant} at rest`).toBe(0);
      await button.hover();
      const hovered = await read(button);
      expect(hovered.alpha, `${variant} hovered`).toBeCloseTo(0.08, 2);
      expect(hovered.contrast, `${variant} hovered`).toBeGreaterThanOrEqual(4.5);
      await page.mouse.down();
      const pressed = await read(button);
      expect(pressed.alpha, `${variant} pressed`).toBeGreaterThan(hovered.alpha);
      expect(pressed.contrast, `${variant} pressed`).toBeGreaterThanOrEqual(4.5);
      await page.mouse.up();
    }
  });
}

test("one that is off or busy shows none @interaction", async ({ page }) => {
  for (const [story, row] of [["button--aria-disabled", "aria-disabled"], ["button--aria-disabled", "disabled"], ["button--busy", "busy"]] as const) {
    await open(page, story);
    for (const variant of PLAIN) {
      const button = page.getByTestId(row).locator(`[data-variant="${variant}"]`);
      const box = (await button.boundingBox())!;
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
      await page.mouse.down();
      expect((await read(button)).alpha, `${row} ${variant}`).toBe(0);
      await page.mouse.up();
    }
  }
});

test("it gives under a press as any button does, ground and all @interaction", async ({ page }) => {
  await open(page, "button--neutral");
  await page.emulateMedia({ reducedMotion: "no-preference" });
  const button = page.locator("#storybook-root button");
  const width = () => button.evaluate((el) => el.getBoundingClientRect().width);
  const rest = await width();
  await button.hover();
  await page.mouse.down();
  await expect.poll(width).toBeCloseTo(Math.max(rest * 0.9, rest - 4), 1);
  await expect.poll(async () => (await read(button)).alpha).toBeCloseTo(0.11, 2);
  await page.mouse.up();
  await expect.poll(width).toBe(rest);
});

test("joined, only the button under the pointer has a ground, and it reaches the line @interaction", async ({ page }) => {
  await open(page, "buttongroup--variants");
  const [first, middle, last] = await page.getByRole("group", { name: "neutral", exact: true }).getByRole("button").all();
  await middle!.hover();
  await page.mouse.down();
  expect((await read(middle!)).alpha).toBeCloseTo(0.11, 2);
  expect((await read(first!)).alpha).toBe(0);
  expect((await read(last!)).alpha).toBe(0);
  const [a, b, c] = await Promise.all([first!, middle!, last!].map(async (el) => (await el.boundingBox())!));
  expect(b!.x).toBeCloseTo(a!.x + a!.width, 1);
  expect(c!.x).toBeCloseTo(b!.x + b!.width, 1);
  await page.mouse.up();
});

test("an IconButton has the same ones @interaction", async ({ page }) => {
  await open(page, "iconbutton--neutral");
  const button = page.locator("#storybook-root button");
  await button.hover();
  expect((await read(button)).alpha).toBeCloseTo(0.08, 2);
});

test("in forced colours it has the system's colours, as a ghost button has @interaction", async ({ page }) => {
  notIn(["webkit"], NO_FORCED_COLOURS);
  await open(page, "button--busy");
  await page.emulateMedia({ forcedColors: "active", reducedMotion: "reduce" });
  const look = async (variant: string) => {
    const button = page.getByTestId("rest").locator(`[data-variant="${variant}"]`);
    await button.hover();
    await read(button);
    return button.evaluate((el) => {
      const { color, backgroundColor } = getComputedStyle(el);
      // The system's colour takes the place of ours and keeps how strong it was.
      return [color, backgroundColor.match(/[\d.]+/g)!.slice(0, 3).join(" ")];
    });
  };
  const ghost = await look("ghost");
  for (const variant of PLAIN) expect(await look(variant), variant).toEqual(ghost);
});
