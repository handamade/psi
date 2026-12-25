import { test, expect } from "@playwright/test";
import { engine } from "./engines";

/** D171 — a Split, proven in a browser: the drag, the line staying put under a
 * wide child, the focus ring, and F6 through an AppShell. No screenshots. */

const story = (id: string) => `/iframe.html?id=components-split--${id}&globals=theme:light`;

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
});

test("dragging the handle resizes the first pane @interaction", async ({ page }) => {
  await page.goto(story("horizontal"), { waitUntil: "networkidle" });
  const handle = page.getByRole("separator", { name: "Resize orders and detail" });
  const root = page.locator("[data-psi-split]");
  const box = (await root.boundingBox())!;
  const h = (await handle.boundingBox())!;
  await page.mouse.move(h.x + h.width / 2, h.y + h.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.6, h.y + h.height / 2, { steps: 5 });
  await page.mouse.up();
  await expect(handle).toHaveAttribute("aria-valuenow", "60");
  const pane = (await page.getByRole("region", { name: "Orders" }).boundingBox())!;
  expect(Math.abs(pane.width - (box.width - 8) * 0.6)).toBeLessThan(2);
});

test("a wide child does not push the line @interaction", async ({ page }) => {
  await page.goto(story("horizontal"), { waitUntil: "networkidle" });
  const before = (await page.getByRole("separator").boundingBox())!.x;
  await page.getByRole("region", { name: "Orders" }).evaluate((el) => {
    const wide = document.createElement("div");
    wide.style.inlineSize = "4000px";
    wide.textContent = "wide";
    el.append(wide);
  });
  expect((await page.getByRole("separator").boundingBox())!.x).toBe(before);
});

test("the handle draws the focus ring and the accent line when tabbed to @interaction", async ({ page }) => {
  await page.goto(story("horizontal"), { waitUntil: "networkidle" });
  await page.keyboard.press("Tab");
  const handle = page.getByRole("separator");
  await expect(handle).toBeFocused();
  await expect(handle).toHaveCSS("outline-style", "solid");
  const accent = await page.evaluate(() => {
    const probe = document.createElement("div");
    probe.style.backgroundColor = "var(--psi-fill-accent)";
    document.body.append(probe);
    return getComputedStyle(probe).backgroundColor;
  });
  // The line fades to the accent.
  await expect.poll(() => handle.evaluate((el) => getComputedStyle(el, "::before").backgroundColor)).toBe(accent);
});

test("F6 walks the header and the three panes of an AppShell @interaction", async ({ page }) => {
  await page.goto(story("in-app-shell"), { waitUntil: "networkidle" });
  // The story brings its own frame: no 320px box from the meta around the shell.
  expect(await page.locator("#storybook-root div[style*='block-size: 320px']").count()).toBe(0);
  const names: string[] = [];
  for (let i = 0; i < 4; i += 1) {
    await page.keyboard.press("F6");
    names.push(await page.evaluate(() => document.activeElement?.getAttribute("aria-label") ?? document.activeElement?.tagName ?? ""));
  }
  expect(names).toEqual(["Header", "Positions", "Prices", "Charts"]);
  const ring = await page.evaluate(() => getComputedStyle(document.activeElement!).outlineStyle);
  expect(ring).toBe("solid");
});

test("the focused header draws its ring over a NavBar @interaction", async ({ page }) => {
  await page.goto(story("in-app-shell"), { waitUntil: "networkidle" });
  await page.keyboard.press("F6");
  // The NavBar fills the header, is sticky at --psi-z-nav and blurs what is
  // behind it, so the header's own outline shows only as a tint. The ring is
  // drawn on ::after at the NavBar's z-index, later in tree order.
  const layer = await page.evaluate(() => {
    const header = document.activeElement as HTMLElement;
    const after = getComputedStyle(header, "::after");
    const nav = getComputedStyle(header.firstElementChild!);
    return { content: after.content, outline: after.outlineStyle, z: after.zIndex, navZ: nav.zIndex, fv: header.matches(":focus-visible") };
  });
  expect(layer.fv).toBe(true);
  expect(layer.content).toBe('""');
  expect(layer.outline).toBe("solid");
  expect(Number(layer.z)).toBeGreaterThanOrEqual(Number(layer.navZ));
});

test("while dragging, the page shows the resize cursor and text selection is off @interaction", async ({ page }) => {
  await page.goto(story("horizontal"), { waitUntil: "networkidle" });
  // Something of the app's outside the split, with a cursor of its own.
  await page.evaluate(() => {
    const link = document.createElement("a");
    link.href = "#outside";
    link.id = "outside";
    link.textContent = "Outside the split";
    link.style.cssText = "display: block; cursor: help";
    document.body.append(link);
  });
  const handle = page.getByRole("separator");
  const root = page.locator("[data-psi-split]");
  const box = (await root.boundingBox())!;
  const h = (await handle.boundingBox())!;
  const y = h.y + h.height / 2;
  await page.mouse.move(h.x + h.width / 2, y);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.7, y, { steps: 5 });
  await expect(root).toHaveAttribute("data-dragging", "true");
  // The element under the pointer is a pane, not the handle: it inherits the cursor.
  const probe = async (x: number, py: number) =>
    page.evaluate(([px, pyy]) => {
      const el = document.elementFromPoint(px, pyy)!;
      return { tag: el.tagName, cursor: getComputedStyle(el).cursor, select: getComputedStyle(el).userSelect || getComputedStyle(el).webkitUserSelect };
    }, [x, py]);
  const overPane = await probe(box.x + box.width * 0.9, y);
  expect(overPane.cursor).toBe("col-resize");
  // Firefox says "auto" for what an element takes from the one above it. That
  // nothing is selected is checked at the end, in every browser.
  const off = engine() === "firefox" ? "auto" : "none";
  expect(overPane.select).toBe(off);
  const rootStyle = await root.evaluate((el) => ({ cursor: getComputedStyle(el).cursor, select: getComputedStyle(el).userSelect || getComputedStyle(el).webkitUserSelect }));
  expect(rootStyle).toEqual({ cursor: "col-resize", select: "none" });
  // D192: outside the split too, over a cursor of the app's own.
  const outside = (await page.locator("#outside").boundingBox())!;
  await page.mouse.move(outside.x + 40, outside.y + outside.height / 2, { steps: 5 });
  expect(await probe(outside.x + 40, outside.y + outside.height / 2)).toEqual({ tag: "A", cursor: "col-resize", select: off });
  // No selection was started by the drag.
  expect(await page.evaluate(() => window.getSelection()?.toString() ?? "")).toBe("");
  await page.mouse.up();
  await expect(root).not.toHaveAttribute("data-dragging");
  await expect(page.locator("#outside")).toHaveCSS("cursor", "help");
});

test("a drag ends when the browser takes the pointer away (D192) @interaction", async ({ page }) => {
  await page.goto(story("horizontal"), { waitUntil: "networkidle" });
  const handle = page.getByRole("separator");
  const root = page.locator("[data-psi-split]");
  const h = (await handle.boundingBox())!;
  const y = h.y + h.height / 2;
  await handle.evaluate((el) => el.addEventListener("pointerdown", (e) => el.setAttribute("data-pointer", String((e as PointerEvent).pointerId))));
  await page.mouse.move(h.x + h.width / 2, y);
  await page.mouse.down();
  await page.mouse.move(h.x + 60, y, { steps: 3 });
  await expect(root).toHaveAttribute("data-dragging", "true");
  await handle.evaluate((el) => el.releasePointerCapture(Number(el.getAttribute("data-pointer"))));
  await page.mouse.move(h.x + 62, y);
  await expect(root).not.toHaveAttribute("data-dragging");
  const size = await handle.getAttribute("aria-valuenow");
  await page.mouse.move(h.x + 200, y, { steps: 3 });
  await page.mouse.move(h.x + 60, y, { steps: 3 });
  expect(await handle.getAttribute("aria-valuenow")).toBe(size);
  await page.mouse.up();
});

test("a real drag that collapses a pane keeps the size from before it for Enter (D192) @interaction", async ({ page }) => {
  await page.goto(story("collapse-from-app"), { waitUntil: "networkidle" });
  const handle = page.getByRole("separator");
  const box = (await page.locator("[data-psi-split]").boundingBox())!;
  const h = (await handle.boundingBox())!;
  const y = h.y + h.height / 2;
  await page.mouse.move(h.x + h.width / 2, y);
  await page.mouse.down();
  await page.mouse.move(box.x + 2, y, { steps: 40 });
  await page.mouse.up();
  await expect(handle).toHaveAttribute("aria-valuenow", "0");
  await handle.press("Enter");
  await expect(handle).toHaveAttribute("aria-valuenow", "40");
});

test("F6 goes on from a handle, passes what cannot be reached, and works beside a dialog that is not modal (D192) @interaction", async ({ page }) => {
  await page.goto(story("in-app-shell"), { waitUntil: "networkidle" });
  const press = async (key: string) => {
    await page.keyboard.press(key);
    return page.evaluate(() => document.activeElement?.getAttribute("aria-label") ?? document.activeElement?.tagName ?? "");
  };
  const inner = page.getByRole("separator", { name: "Resize prices and charts" });
  await inner.focus();
  expect(await press("F6")).toBe("Charts");
  await inner.focus();
  expect(await press("Shift+F6")).toBe("Prices");

  const prices = page.locator('[aria-label="Prices"]');
  await prices.evaluate((el: HTMLElement) => (el.style.visibility = "hidden"));
  await page.locator('[aria-label="Charts"]').evaluate((el) => el.setAttribute("inert", ""));
  await page.locator('[aria-label="Positions"]').focus();
  expect(await press("F6"), "past both, round to the header").toBe("Header");
  expect(await press("F6")).toBe("Positions");

  const dialog = (open: "show" | "showModal") =>
    page.evaluate((how) => {
      document.querySelector("dialog")?.remove();
      const el = document.createElement("dialog");
      el.innerHTML = '<button aria-label="Find">Find</button>';
      document.body.prepend(el);
      el[how]();
      el.querySelector("button")!.focus();
    }, open);
  await dialog("show");
  expect(await press("F6")).toBe("Header");
  await dialog("showModal");
  expect(await press("F6")).toBe("Find");
});

test("collapsing a pane that holds focus moves focus to the handle @interaction", async ({ page }) => {
  await page.goto(story("collapse-from-app"), { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Cancel order" }).focus();
  await expect(page.getByRole("button", { name: "Cancel order" })).toBeFocused();
  // A scripted click, so that focus stays in the pane until the size changes
  // (a real click on the app's button would move focus there first).
  await page.getByRole("button", { name: "Collapse orders" }).evaluate((el) => (el as HTMLElement).click());
  await expect(page.getByRole("separator")).toHaveAttribute("aria-valuenow", "0");
  await expect(page.getByRole("separator")).toBeFocused();
});

test("collapsing from the app does not steal focus once it has left the pane @interaction", async ({ page }) => {
  await page.goto(story("collapse-from-app"), { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Cancel order" }).focus();
  // Focus leaves the pane, to nothing (body).
  await page.getByRole("button", { name: "Cancel order" }).blur();
  expect(await page.evaluate(() => document.activeElement === document.body)).toBe(true);
  // The app button is reached without a click, so focus stays nowhere.
  await page.getByRole("button", { name: "Collapse orders" }).evaluate((el) => (el as HTMLElement).click());
  await expect(page.getByRole("separator")).toHaveAttribute("aria-valuenow", "0");
  await expect(page.getByRole("separator")).not.toBeFocused();
  expect(await page.evaluate(() => document.activeElement === document.body)).toBe(true);
});

test("a collapsed pane stays hidden under a consumer class that sets display @interaction", async ({ page }) => {
  await page.goto(story("collapsed"), { waitUntil: "networkidle" });
  const display = await page.evaluate(() => {
    const css = document.createElement("style");
    css.textContent = ".consumer-pane { display: flex; }";
    document.head.append(css);
    const pane = document.querySelector<HTMLElement>("[data-psi-split-pane][hidden]")!;
    pane.classList.add("consumer-pane");
    return getComputedStyle(pane).display;
  });
  expect(display).toBe("none");
});
