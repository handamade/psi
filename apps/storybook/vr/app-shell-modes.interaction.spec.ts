import { test, expect } from "@playwright/test";
import type { Page } from "@playwright/test";
import { chromiumOnly, engine, TOOL } from "./engines";

/** D188 — the rail, the sidebar over the page, a narrow window's first paint and
 * the back-button recipe, in a browser: all of it is layout, focus and what
 * `inert` and `visibility` do, none of which jsdom has. */

const open = (page: Page, id: string, theme = "light") =>
  page.goto(`/iframe.html?id=components-appshell-sidebar-modes--${id}&globals=theme:${theme}`, { waitUntil: "networkidle" });
const phone = (page: Page) => page.setViewportSize({ width: 375, height: 700 });
const state = (page: Page) => page.locator("[data-psi-app-shell]").getAttribute("data-psi-sidebar-state");
const box = async (page: Page, selector: string) => (await page.locator(selector).first().boundingBox())!;
const settle = (page: Page) =>
  page.evaluate(() => Promise.allSettled(document.getAnimations().map((animation) => animation.finished)));
const menu = (page: Page) => page.locator('[aria-controls="sidebar"]');
const focused = (page: Page) => page.evaluate(() => document.activeElement?.getAttribute("aria-label") ?? document.activeElement?.textContent ?? "");

for (const id of ["rail", "rail-sliding"]) {
  test(`${id}: 56px of icons, each where it was, with its name @interaction`, async ({ page }) => {
    await open(page, id);
    expect(await state(page)).toBe("rail");
    expect((await box(page, "#sidebar")).width).toBe(56);
    expect((await box(page, "#main")).x).toBe(56);
    const icon = '#sidebar nav a[href="#overview"] svg';
    const closed = await box(page, icon);
    const row = await box(page, '#sidebar nav a[href="#overview"]');
    expect(closed.x + closed.width / 2).toBe(28);
    expect(row).toMatchObject({ x: 8, width: 40, height: 32 });
    await expect(page.getByRole("link", { name: "Overview", exact: true })).toBeVisible();
    await expect(page.getByRole("link", { name: "Customers waiting for a first answer 12" })).toBeVisible();
    // Every row is one row high, a long name's too, and nothing scrolls sideways.
    const heights = await page.locator("#sidebar nav > ul > li").evaluateAll((els) => els.map((el) => el.getBoundingClientRect().height));
    expect(heights).toEqual([32, 32, 32, 32, 32]);
    // Nothing of a name is painted.
    const shown = await page.locator("#sidebar nav > ul > li > :is(a, button) > :not(:first-child)").evaluateAll((els) =>
      els.filter((el) => getComputedStyle(el).opacity !== "0").length,
    );
    expect(shown).toBe(0);
    await menu(page).click();
    await settle(page);
    expect(await state(page)).toBe("open");
    expect((await box(page, "#sidebar")).width).toBe(256);
    expect((await box(page, icon)).x).toBe(closed.x);
    expect((await box(page, '#sidebar nav a[href="#customers"]')).height).toBeGreaterThan(32);
    await menu(page).click();
    await settle(page);
    expect((await box(page, "#sidebar")).width).toBe(56);
  });
}

test("the rail follows the menu's own padding (D189), and its icons still keep their place @interaction", async ({ page }) => {
  await open(page, "rail");
  await page.evaluate(() => document.documentElement.style.setProperty("--psi-nav-tree-item-padding-inline", "8px"));
  const icon = '#sidebar nav a[href="#overview"] svg';
  expect((await box(page, "#sidebar")).width).toBe(48);
  const closed = await box(page, icon);
  expect(closed.x + closed.width / 2).toBe(24);
  await menu(page).click();
  await settle(page);
  expect((await box(page, icon)).x).toBe(closed.x);
});

test("the rail shows a name beside its icon on hover and on focus, and Escape hides it @interaction", async ({ page }) => {
  await open(page, "rail");
  await page.locator('#sidebar a[href="#overview"]').hover();
  const hint = page.locator('[role="tooltip"]');
  await expect(hint).toHaveText("Overview");
  const bubble = await box(page, '[role="tooltip"] > *');
  const row = await box(page, '#sidebar a[href="#overview"]');
  expect(bubble.x).toBeGreaterThanOrEqual(row.x + row.width);
  expect(Math.abs(bubble.y + bubble.height / 2 - (row.y + row.height / 2))).toBeLessThanOrEqual(1);
  // The pointer can go onto it.
  await page.mouse.move(bubble.x + 10, bubble.y + bubble.height / 2, { steps: 5 });
  await page.waitForTimeout(250);
  await expect(hint).toHaveText("Overview");
  await page.keyboard.press("Escape");
  await expect(hint).toHaveCount(0);
  await page.mouse.move(600, 500);
  await page.locator('#sidebar a[href="#overview"]').focus();
  await page.keyboard.press("Tab");
  await expect(hint).toHaveText("Customers waiting for a first answer 12");
  await page.keyboard.press("Tab");
  await expect(hint).toHaveText("Reports");
  await menu(page).focus();
  await expect(hint).toHaveCount(0);
  // The entries keep no trace of it.
  expect(await page.locator('#sidebar a[href="#overview"]').getAttribute("style")).toBeFalsy();
});

test("a group in the rail stands for its page, and opens the sidebar at that group @interaction", async ({ page }) => {
  await open(page, "rail");
  const reports = page.getByRole("button", { name: "Reports" });
  const settings = page.getByRole("button", { name: "Settings" });
  const bg = (el: typeof reports) => el.evaluate((node) => getComputedStyle(node).backgroundColor);
  expect(await bg(reports)).not.toBe(await bg(settings));
  await expect(page.getByRole("link", { name: "Sales" })).toHaveCount(0);
  // D192: the group says what is there.
  await expect(reports).toHaveAttribute("aria-expanded", "false");
  await reports.click();
  expect(await state(page)).toBe("open");
  await expect(reports).toHaveAttribute("aria-expanded", "true");
  await expect(page.getByRole("link", { name: "Sales" })).toBeVisible();
  expect(await bg(reports)).not.toBe(await bg(page.locator('#sidebar a[aria-current="page"]')));
  await menu(page).click();
  await settings.press("Enter");
  await expect(page.getByRole("link", { name: "Profile" })).toBeVisible();
  await expect(settings).toBeFocused();
});

test("the rail fades its names only when it slides, and the chevron keeps its own turn @interaction", async ({ page }) => {
  const list = () => page.locator("#sidebar button[aria-expanded] > svg").first().evaluate((el) => getComputedStyle(el).transitionProperty);
  await open(page, "rail");
  expect(await list()).toBe("transform");
  await open(page, "rail-sliding");
  expect(await list()).toBe("opacity, transform");
});

test("a menu opened from the rail shows its items whole, and they get no hint @interaction", async ({ page }) => {
  await open(page, "rail-with-menu");
  await page.getByRole("button", { name: "More" }).click();
  const item = page.getByRole("menuitem", { name: "Rename the project" });
  await expect(item).toBeVisible();
  expect(await item.evaluate((el) => [...el.querySelectorAll("*")].every((part) => getComputedStyle(part).opacity === "1"))).toBe(true);
  await item.hover();
  await page.waitForTimeout(250);
  await expect(page.locator('[role="tooltip"]', { hasText: "Rename" })).toHaveCount(0);
});

test("in forced colours the rail still marks the current page @interaction", async ({ page }) => {
  await page.emulateMedia({ forcedColors: "active" });
  await open(page, "rail");
  const colors = await page.getByRole("button", { name: "Reports" }).evaluate((el) => ({
    bar: getComputedStyle(el, "::before").backgroundColor,
    under: getComputedStyle(el).backgroundColor,
  }));
  expect(colors.bar).not.toBe(colors.under);
});

test("a sidebar whose first control is hidden by CSS puts focus on the next @interaction", async ({ page }) => {
  await phone(page);
  await open(page, "overlay");
  await page.addStyleTag({ content: '#sidebar a[href="#overview"] { display: none }' });
  await menu(page).click();
  await expect(page.locator('#sidebar a[href="#customers"]')).toBeFocused();
});

test("printing from a wide window moves neither the sidebar nor focus @interaction", async ({ page }) => {
  chromiumOnly(TOOL.pdf);
  await open(page, "overlay");
  const link = page.locator('#sidebar a[href="#overview"]');
  await link.focus();
  await page.evaluate(() => {
    const seen: string[] = [];
    (window as unknown as { seen: string[] }).seen = seen;
    const root = document.querySelector("[data-psi-app-shell]")!;
    new MutationObserver(() => seen.push(root.getAttribute("data-psi-sidebar-state")!)).observe(root, { attributes: true });
  });
  await page.pdf({ format: "A4" });
  expect(await page.evaluate(() => (window as unknown as { seen: string[] }).seen)).toEqual([]);
  await expect(link).toBeFocused();
});

test("the rail mirrors in right-to-left @interaction", async ({ page }) => {
  await open(page, "rail");
  await page.evaluate(() => (document.documentElement.dir = "rtl"));
  const sidebar = await box(page, "#sidebar");
  expect(sidebar).toMatchObject({ x: 1000 - 56, width: 56 });
  await page.locator('#sidebar a[href="#overview"]').hover();
  await expect(page.locator('[role="tooltip"]')).toHaveText("Overview");
  const bubble = await box(page, '[role="tooltip"] > *');
  expect(bubble.x + bubble.width).toBeLessThanOrEqual(sidebar.x + 8);
});

for (const id of ["overlay", "both"]) {
  test(`${id}: on a phone the sidebar lies over the page and holds the keyboard @interaction`, async ({ page }) => {
    await phone(page);
    await open(page, id);
    expect(await state(page)).toBe("closed");
    expect((await box(page, "#main")).width).toBe(375);
    await expect(page.getByRole("navigation", { name: "Main" })).toHaveCount(0);
    await menu(page).click();
    await expect(page.locator('#sidebar a[href="#overview"]')).toBeFocused();
    await settle(page);
    expect(await box(page, "#sidebar")).toEqual({ x: 0, y: 0, width: 256, height: 700 });
    // The page keeps its place under it.
    expect(await box(page, "#main")).toMatchObject({ x: 0, width: 375 });
    // Tab goes round the sidebar and the browser, never into the page.
    const reached: string[] = [];
    for (let i = 0; i < 12; i += 1) {
      await page.keyboard.press("Tab");
      reached.push(
        await page.evaluate(() => {
          const at = document.activeElement;
          return at === document.body ? "browser" : at?.closest("#sidebar") ? "sidebar" : "page";
        }),
      );
    }
    // Playwright's Firefox has no browser around the page to go to.
    expect(new Set(reached)).toEqual(new Set(engine() === "firefox" ? ["sidebar"] : ["sidebar", "browser"]));
    await page.keyboard.press("Escape");
    await expect(menu(page)).toBeFocused();
    await settle(page);
    expect(await state(page)).toBe("closed");
    await expect(page.locator("#sidebar")).toBeHidden();
    await page.keyboard.press("Tab");
    expect(await focused(page)).toBe("Acme");
  });

  test(`${id}: the scrim and a link close it, a button and a group do not @interaction`, async ({ page }) => {
    await phone(page);
    await open(page, id);
    await menu(page).click();
    await settle(page);
    await page.mouse.click(340, 400);
    await expect(menu(page)).toBeFocused();
    expect(await state(page)).toBe("closed");
    await menu(page).click();
    await page.getByRole("button", { name: "Settings" }).click();
    expect(await state(page)).toBe("open");
    await page.getByRole("link", { name: "Profile" }).click();
    expect(await state(page)).toBe("closed");
    expect(new URL(page.url()).hash).toBe("#profile");
    await expect(menu(page)).toBeFocused();
  });
}

test("a Dialog the page opens from the overlay can be used, and Escape closes it first @interaction", async ({ page }) => {
  await phone(page);
  await open(page, "overlay");
  await menu(page).click();
  await page.getByRole("link", { name: "New project" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  expect(await dialog.evaluate((el) => el.contains(document.activeElement))).toBe(true);
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  expect(await state(page)).toBe("open");
  await expect(page.getByRole("link", { name: "New project" })).toBeFocused();
  await page.keyboard.press("Escape");
  expect(await state(page)).toBe("closed");
});

test("the overlay slides from the reading side in right-to-left @interaction", async ({ page }) => {
  await phone(page);
  await open(page, "both");
  await page.evaluate(() => (document.documentElement.dir = "rtl"));
  await menu(page).click();
  await settle(page);
  expect(await box(page, "#sidebar")).toMatchObject({ x: 375 - 256, width: 256 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(375);
});

test("the overlay leaves 48px of a very narrow page @interaction", async ({ page }) => {
  await page.setViewportSize({ width: 280, height: 600 });
  await open(page, "overlay");
  await menu(page).click();
  expect((await box(page, "#sidebar")).width).toBe(232);
});

test("a wide window has a column again, and a narrow one never opens by itself @interaction", async ({ page }) => {
  await open(page, "overlay");
  expect(await state(page)).toBe("open");
  expect((await box(page, "#main")).x).toBe(256);
  await phone(page);
  await expect.poll(() => state(page)).toBe("closed");
  await menu(page).click();
  await page.setViewportSize({ width: 1000, height: 700 });
  await expect.poll(async () => (await box(page, "#main")).x).toBe(256);
  await expect(page.locator("[inert]")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Close sidebar" })).toHaveCount(0);
});

for (const [id, motion] of [["plain", "instant"], ["rail-sliding", "slide"]] as const) {
  test(`${motion}: focus goes back to the toggle, on a phone too @interaction`, async ({ page }) => {
    await phone(page);
    await open(page, id);
    await menu(page).click();
    await settle(page);
    await page.locator('#sidebar a[href="#overview"]').focus();
    // By script: a real press would move focus itself.
    await menu(page).evaluate((el) => (el as HTMLElement).click());
    await expect(menu(page)).toBeFocused();
    await settle(page);
    await expect(page.locator("#sidebar")).toBeHidden();
    if (motion === "slide") await expect(page.locator("#sidebar")).toHaveAttribute("inert", "");
  });
}

test("a sidebar that slides shut is inert only when the close has ended @interaction", async ({ page }) => {
  await page.goto("/iframe.html?id=components-appshell--sliding&globals=theme:light", { waitUntil: "networkidle" });
  const during = await page.evaluate(async () => {
    (document.querySelector('[aria-controls="sidebar"]') as HTMLElement).click();
    await new Promise((done) => setTimeout(done));
    // Held, so that a slow machine does not see the end of the close instead.
    const running = document.getAnimations();
    running.forEach((animation) => animation.pause());
    await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
    const inert = document.getElementById("sidebar")!.hasAttribute("inert");
    running.forEach((animation) => animation.play());
    return { inert, running: running.length > 0 };
  });
  expect(during).toEqual({ inert: false, running: true });
  await expect(page.locator("#sidebar")).toHaveAttribute("inert", "");
  await menu(page).click();
  await expect(page.locator("#sidebar")).not.toHaveAttribute("inert");
});

for (const id of ["first-paint", "first-paint-both"]) {
  test(`${id}: before React runs, a phone has the page and no sidebar, and nothing moves after @interaction`, async ({ page }) => {
    await phone(page);
    await open(page, id);
    const look = async () => ({
      main: await box(page, "#main"),
      sidebar: await page.locator("#sidebar").isVisible(),
      scrim: await page.getByRole("button", { name: "Close sidebar" }).count(),
    });
    const before = await look();
    expect(before).toMatchObject({ main: { x: 0, width: 375 }, sidebar: false, scrim: 0 });
    await page.evaluate(() => window.dispatchEvent(new Event("psi-hydrate")));
    await expect.poll(() => state(page)).toBe("closed");
    expect(await look()).toEqual(before);
  });

  test(`${id}: a wide window has its sidebar before React runs @interaction`, async ({ page }) => {
    await open(page, id);
    expect((await box(page, "#main")).x).toBe(256);
  });
}

test("an app that says sidebarOpen itself keeps its sidebar on a phone @interaction", async ({ page }) => {
  await phone(page);
  await open(page, "first-paint-open");
  expect((await box(page, "#main")).x).toBe(256);
});

test("the back-button recipe: main goes back to where it was, a new page starts at its top @interaction", async ({ page }) => {
  await open(page, "back-button");
  const top = () => page.evaluate(() => document.getElementById("main")!.scrollTop);
  await page.evaluate(() => document.getElementById("main")!.scrollTo(0, 900));
  await page.waitForTimeout(100);
  await page.getByRole("button", { name: "Order 25", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Order 25");
  expect(await top()).toBe(0);
  await page.evaluate(() => document.getElementById("main")!.scrollTo(0, 300));
  await page.waitForTimeout(100);
  await page.goBack();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Orders");
  expect(await top()).toBe(900);
  await page.goForward();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Order 25");
  expect(await top()).toBe(300);
});

for (const [what, tag] of [["a dialog", "dialog"], ["a popover", "div"]] as const) {
  test(`the rail inside ${what} hides its names too (D207) @interaction`, async ({ page }) => {
    await open(page, "rail");
    const shown = await page.evaluate((tag) => {
      const layer = document.createElement(tag);
      if (tag === "div") layer.setAttribute("popover", "manual");
      const root = document.getElementById("storybook-root")!;
      root.replaceWith(layer);
      layer.append(root);
      if (layer instanceof HTMLDialogElement) layer.showModal();
      else layer.showPopover();
      return {
        names: [...document.querySelectorAll("#sidebar nav > ul > li > :is(a, button) > :not(:first-child)")].map((el) => getComputedStyle(el).opacity),
        lists: [...document.querySelectorAll("#sidebar nav ul ul")].map((el) => getComputedStyle(el).display),
      };
    }, tag);
    expect(new Set(shown.names)).toEqual(new Set(["0"]));
    expect(new Set(shown.lists)).toEqual(new Set(["none"]));
  });
}

test("a dialog in the sidebar of a shell that is in a dialog still shows its own entries whole (D207) @interaction", async ({ page }) => {
  await open(page, "rail");
  const opacity = await page.evaluate(() => {
    const nav = document.querySelector("#sidebar nav")!;
    nav.insertAdjacentHTML("beforeend", '<div popover="manual"><a href="#x"><i aria-hidden="true"></i><span id="own">Rename</span></a></div>');
    const own = document.getElementById("own")!;
    own.closest<HTMLElement>("[popover]")!.showPopover();
    const layer = document.createElement("dialog");
    const root = document.getElementById("storybook-root")!;
    root.replaceWith(layer);
    layer.append(root);
    layer.showModal();
    return getComputedStyle(own).opacity;
  });
  expect(opacity).toBe("1");
});

/** Another library's modal, in the page or in a shadow root in it. */
const openTheirs = (page: Page, shadow: boolean) =>
  page.evaluate((shadow) => {
    const main = document.getElementById("main")!;
    const holder = document.createElement("div");
    holder.id = "holder";
    main.append(holder);
    const root = shadow ? holder.attachShadow({ mode: "open" }) : holder;
    root.innerHTML = '<dialog><button>OK</button></dialog>';
    root.querySelector("dialog")!.showModal();
  }, shadow);
const theirs = (page: Page) =>
  page.evaluate(() => {
    const holder = document.getElementById("holder")!;
    const root = holder.shadowRoot ?? holder;
    const dialog = root.querySelector("dialog")!;
    const button = root.querySelector("button")!;
    const r = button.getBoundingClientRect();
    const tree = holder.shadowRoot ?? document;
    return {
      open: dialog.open,
      focus: tree.activeElement === button,
      pressed: tree.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2) === button,
    };
  });

for (const shadow of [false, true]) {
  const where = shadow ? "in a shadow root" : "in main";
  test(`another library's dialog ${where}, opened under the overlay, can be used, and Escape closes it first (D207) @interaction`, async ({ page }) => {
    await phone(page);
    await open(page, "overlay");
    await menu(page).click();
    await expect(page.locator('#sidebar a[href="#overview"]')).toBeFocused();
    await openTheirs(page, shadow);
    await expect.poll(() => theirs(page)).toEqual({ open: true, focus: true, pressed: true });
    await page.keyboard.press("Escape");
    await expect.poll(async () => (await theirs(page)).open).toBe(false);
    expect(await state(page)).toBe("open");
    // With the dialog gone, the sidebar closes as it did.
    await page.keyboard.press("Escape");
    expect(await state(page)).toBe("closed");
  });

  test(`F6 leaves the key alone under another library's modal ${where} (D207) @interaction`, async ({ page }) => {
    await open(page, "plain");
    await openTheirs(page, shadow);
    const prevented = await page.evaluate(() => !document.body.dispatchEvent(new KeyboardEvent("keydown", { key: "F6", bubbles: true, cancelable: true })));
    expect(prevented).toBe(false);
    expect((await theirs(page)).focus).toBe(true);
  });
}
