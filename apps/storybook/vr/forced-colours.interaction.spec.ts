import { test, expect } from "@playwright/test";
import type { Locator, Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

/** D197 — marks that are a background, a gradient or a shadow, in forced
 * colours (a Windows contrast theme): the browser drops all three. Most of it is read from the
 * pixels, since a computed style does not say what was drawn. */

type Rgb = readonly [number, number, number];
interface Clip { x: number; y: number; width: number; height: number }

const pixels = async (page: Page, clip: Clip): Promise<Rgb[]> => {
  const png = (await page.screenshot({ clip })).toString("base64");
  return page.evaluate(async (data) => {
    const img = new Image();
    img.src = `data:image/png;base64,${data}`;
    await img.decode();
    const c = document.createElement("canvas");
    c.width = img.width;
    c.height = img.height;
    const ctx = c.getContext("2d")!;
    ctx.drawImage(img, 0, 0);
    const px = ctx.getImageData(0, 0, img.width, img.height).data;
    return Array.from({ length: px.length / 4 }, (_, i) => [px[4 * i]!, px[4 * i + 1]!, px[4 * i + 2]!] as const);
  }, png);
};

/** What the browser paints for a system colour. It is not the same in a part
 * with a theme of its own, so a mark there is compared `within` that part. */
const system = async (page: Page, name: string, within = "body"): Promise<Rgb> => {
  await page.evaluate(([colour, parent]) => {
    const probe = document.createElement("div");
    probe.id = "probe";
    probe.style.cssText = `position:fixed;inset:0 auto auto 0;width:4px;height:4px;z-index:9999;forced-color-adjust:none;background:${colour}`;
    document.querySelector(parent!)!.append(probe);
  }, [name, within]);
  const [colour] = await pixels(page, { x: 1, y: 1, width: 1, height: 1 });
  await page.evaluate(() => document.getElementById("probe")!.remove());
  return colour!;
};

const luminance = (c: Rgb) => {
  const [r, g, b] = c.map((v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4)) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: Rgb, b: Rgb) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
};
const distinct = (px: Rgb[]) => [...new Set(px.map(String))];
const box = async (mark: Locator) => (await mark.boundingBox())!;

for (const colorScheme of ["light", "dark"] as const) {
  // The page's own theme is the other one, so a colour of the theme's that
  // stayed would be at its worst on the forced background.
  const theme = colorScheme === "light" ? "dark" : "light";
  const open = async (page: Page, id: string, forced = true) => {
    await page.emulateMedia({ forcedColors: forced ? "active" : "none", colorScheme, reducedMotion: "reduce" });
    await page.goto(`/iframe.html?id=components-${id}&globals=theme:${theme}`, { waitUntil: "networkidle" });
  };

  for (const orientation of ["horizontal", "vertical"] as const) {
    test(`the selected tab's marker is drawn in ${colorScheme} forced colours, ${orientation} @interaction`, async ({ page }) => {
      await open(page, `tabs--${orientation}`);
      const highlight = await system(page, "Highlight");
      expect(contrast(highlight, await system(page, "Canvas"))).toBeGreaterThan(1.5);
      const at = await box(page.locator('[role="tab"][aria-selected="true"]'));
      // It is 2px over the list's 1px rule, along the whole of its edge.
      const marker = orientation === "horizontal"
        ? { x: at.x + 1, y: at.y + at.height - 1, width: at.width - 2, height: 2 }
        : { x: at.x - 1, y: at.y + 1, width: 2, height: at.height - 2 };
      // The emulated Highlight is translucent, so over the rule it is a second shade.
      const drawn = distinct(await pixels(page, marker));
      expect(drawn).toContain(String(highlight));
      expect(drawn).not.toContain(String(await system(page, "Canvas")));
      expect(drawn).not.toContain(String(await system(page, "CanvasText")));
      // An unselected tab has the rule alone.
      const other = await box(page.locator('[role="tab"][aria-selected="false"]').first());
      const rule = orientation === "horizontal"
        ? { x: other.x + 1, y: other.y + other.height - 1, width: other.width - 2, height: 2 }
        : { x: other.x - 1, y: other.y + 1, width: 2, height: other.height - 2 };
      expect(distinct(await pixels(page, rule))).not.toContain(String(highlight));
    });
  }

  test(`Select's chevron is drawn, and the rest of it stays as the browser forces it, in ${colorScheme} forced colours @interaction`, async ({ page }) => {
    const select = page.locator("select").first();
    // What it paints, against a select with no style but a border.
    const paint = (focus: boolean) => page.evaluate(async (focused) => {
      const psi = document.querySelector("select")!;
      const plain = document.createElement("select");
      plain.disabled = psi.disabled;
      plain.style.cssText = "border:1px solid red;background:red;color:red";
      psi.style.background = "red"; // a consumer's colour is forced too
      psi.after(plain);
      const read = async (el: HTMLElement) => {
        if (focused) el.focus();
        await new Promise((done) => requestAnimationFrame(done)); // a changed border starts its transition here
        await Promise.allSettled(el.getAnimations().map((animation) => animation.finished));
        const s = getComputedStyle(el);
        return { color: s.color, background: s.backgroundColor, border: s.borderTopColor };
      };
      const both = { psi: await read(psi), plain: await read(plain) };
      plain.remove();
      return both;
    }, focus);
    const chevron = async (name: string, share: number) => {
      const at = await box(select);
      // The end 24px, clear of the border.
      const px = await pixels(page, { x: at.x + at.width - 26, y: at.y + 4, width: 22, height: at.height - 8 });
      const ground = px[0]!;
      const strongest = px.reduce((a, b) => (contrast(b, ground) > contrast(a, ground) ? b : a));
      // The strokes are 1.5px at 45 degrees, so no pixel is quite the whole colour.
      expect(contrast(strongest, ground), name).toBeGreaterThan(share * contrast(await system(page, name), ground));
    };

    await open(page, "select--default");
    await chevron("FieldText", 0.6);
    for (const focus of [false, true]) {
      const { psi, plain } = await paint(focus);
      expect(psi, focus ? "focus" : "rest").toEqual(plain);
    }
    // Hovered, each in turn: the pointer has to be there.
    await page.evaluate(() => {
      const plain = document.createElement("select");
      plain.id = "plain";
      plain.style.border = "1px solid red";
      document.querySelector("select")!.after(plain);
      (document.activeElement as HTMLElement).blur();
    });
    const hovered = [];
    for (const target of [select, page.locator("#plain")]) {
      await target.hover();
      hovered.push(await target.evaluate(async (el) => {
        await new Promise((done) => requestAnimationFrame(done));
        await Promise.allSettled(el.getAnimations().map((animation) => animation.finished));
        const s = getComputedStyle(el);
        return { hover: el.matches(":hover"), color: s.color, background: s.backgroundColor, border: s.borderTopColor };
      }));
    }
    expect(hovered[0], "hover").toEqual(hovered[1]);
    expect(hovered[0]!.hover).toBe(true);
    await open(page, "select--disabled");
    await chevron("GrayText", 0.6);
    // GrayText is the disabled look; an opacity on top of it was too faint (D207).
    expect(await select.evaluate((el) => getComputedStyle(el).opacity)).toBe("1");
    const { psi, plain } = await paint(false);
    expect(psi).toEqual(plain);
  });

  test(`a menu's ticks are drawn in the item's text colour in ${colorScheme} forced colours @interaction`, async ({ page }) => {
    await open(page, "menu--choices");
    const ticks = page.getByRole("menu").locator("svg");
    await expect(ticks).toHaveCount(2);
    for (const tick of await ticks.all()) {
      const [mark, text] = await tick.evaluate((svg) => [svg, svg.closest("button")!].map((el) => getComputedStyle(el).color));
      expect(mark).toBe(text);
      const px = await pixels(page, await box(tick));
      expect(px.filter((p) => contrast(p, px[0]!) > 4.5).length).toBeGreaterThan(5);
    }
  });

  test(`a Tag in a Combobox has an edge and keeps its size in ${colorScheme} forced colours @interaction`, async ({ page }) => {
    await open(page, "combobox--multiple", false);
    const sizes = () => page.locator("[data-psi-combobox] [data-psi-tag]").evaluateAll((tags) =>
      tags.map((tag) => { const r = tag.getBoundingClientRect(); return [r.x, r.y, r.width, r.height]; }));
    const plain = await sizes();
    expect(plain.length).toBeGreaterThan(3);
    await open(page, "combobox--multiple");
    expect(await sizes()).toEqual(plain);
    const [ink, canvas] = [await system(page, "CanvasText"), await system(page, "Canvas")];
    for (const [x, y, width, height] of plain as [number, number, number, number][]) {
      const middle = { x: Math.round(x + width / 3), width: Math.floor(width / 3), height: 1 };
      expect(distinct(await pixels(page, { ...middle, y: Math.round(y) }))).toEqual([String(ink)]);
      expect(distinct(await pixels(page, { ...middle, y: Math.round(y + height) - 1 }))).toEqual([String(ink)]);
      expect(distinct(await pixels(page, { ...middle, y: Math.round(y) + 2 }))).toEqual([String(canvas)]);
    }
  });

  test(`every Tag has an edge and keeps its size in ${colorScheme} forced colours (D207) @interaction`, async ({ page }) => {
    for (const id of ["tag--all-variants", "tag--subtle-variants", "tag--dismissible"]) {
      await open(page, id, false);
      const sizes = () => page.locator("[data-psi-tag]").evaluateAll((tags) =>
        tags.map((tag) => { const r = tag.getBoundingClientRect(); return [r.x, r.y, r.width, r.height]; }));
      const plain = await sizes();
      expect(plain.length).toBeGreaterThan(0);
      await open(page, id);
      expect(await sizes()).toEqual(plain);
      const ink = await system(page, "CanvasText");
      for (const [x, y, width, height] of plain as [number, number, number, number][]) {
        const middle = { x: Math.round(x + width / 3), width: Math.floor(width / 3), height: 1 };
        expect(distinct(await pixels(page, { ...middle, y: Math.round(y) })), id).toEqual([String(ink)]);
        expect(distinct(await pixels(page, { ...middle, y: Math.round(y + height) - 1 })), id).toEqual([String(ink)]);
      }
    }
  });

  test(`the menu item under the pointer stands out in ${colorScheme} forced colours, and a disabled one does not (D207) @interaction`, async ({ page }) => {
    await open(page, "menu--with-disabled-item");
    if ((await page.getByRole("menuitem").count()) === 0) await page.getByRole("button").first().click();
    const ground = async (item: Locator) => {
      const at = await box(item);
      return (await pixels(page, { x: at.x + 3, y: at.y + at.height / 2, width: 1, height: 1 }))[0]!;
    };
    const live = page.locator('[role="menuitem"]:not([aria-disabled="true"], :disabled)').first();
    const off = page.locator('[role="menuitem"]:is([aria-disabled="true"], :disabled)').first();
    await page.mouse.move(0, 0);
    const rest = await ground(live);
    await live.hover();
    await page.evaluate(() => Promise.allSettled(document.getAnimations().map((a) => a.finished)));
    expect(String(await ground(live))).toBe(String(await system(page, "Highlight")));
    expect(await live.evaluate((el) => getComputedStyle(el).color)).toBe(
      await page.evaluate(() => { const p = document.createElement("i"); p.style.color = "HighlightText"; document.body.append(p); const c = getComputedStyle(p).color; p.remove(); return c; }),
    );
    // What it holds is in the same ink, whatever its own colour.
    const inside = await live.evaluate((el) => {
      const b = document.createElement("b");
      b.className = "probe";
      const style = document.createElement("style");
      style.textContent = "@layer psi.components { .probe { color: rgb(1, 2, 3); background: rgb(4, 5, 6); } }";
      b.textContent = "New";
      el.append(style, b);
      return [getComputedStyle(b).color, getComputedStyle(el).color, getComputedStyle(b).backgroundColor];
    });
    expect(inside[0]).toBe(inside[1]);
    expect(inside[2]).toBe("rgba(0, 0, 0, 0)");
    await off.hover();
    expect(String(await ground(off))).toBe(String(rest));
  });

  test(`the item of an open submenu stands out in ${colorScheme} forced colours, its arrow with it (D207) @interaction`, async ({ page }) => {
    await open(page, "menu--submenu");
    const item = page.getByRole("menuitem", { name: "Move to", exact: true });
    await expect(item).toHaveAttribute("aria-expanded", "true");
    await page.mouse.move(0, 0);
    await page.evaluate(() => Promise.allSettled(document.getAnimations().map((a) => a.finished)));
    const at = await box(item);
    const [ground] = await pixels(page, { x: at.x + 3, y: at.y + at.height / 2, width: 1, height: 1 });
    expect(String(ground)).toBe(String(await system(page, "Highlight")));
    expect(await item.locator("svg").evaluate((el) => getComputedStyle(el).color)).toBe(await item.evaluate((el) => getComputedStyle(el).color));
    // The items of the submenu itself are at rest.
    const inside = await box(page.getByRole("menuitem", { name: "Archive", exact: true }));
    const [rest] = await pixels(page, { x: inside.x + 3, y: inside.y + inside.height / 2, width: 1, height: 1 });
    expect(String(rest)).toBe(String(await system(page, "Canvas")));
  });

  for (const { what, story, arrow, count } of [
    { what: "a Breadcrumb's separators", story: "breadcrumb--default", arrow: "nav li > svg", count: 5 },
    { what: "the separator before a Breadcrumb's … button", story: "breadcrumb--narrow", arrow: "nav li:has([data-psi-icon=more-horizontal]) > svg", count: 3 },
    { what: "the arrow of a menu item whose submenu is closed", story: "menu--submenu", arrow: '[role="menuitem"][aria-expanded="false"]:not([aria-disabled="true"]) > svg', count: 1 },
    // The arrow has the text's colour until an app sets its token, as this story does.
    { what: "the arrows of NavTree's groups", story: "navtree--menu-tokens", arrow: "nav button[aria-expanded] > svg", count: 2 },
  ]) {
    test(`${what} read as the text beside them in ${colorScheme} forced colours @interaction`, async ({ page }) => {
      await open(page, story);
      await page.mouse.move(990, 790);
      const arrows = page.locator(arrow).filter({ visible: true });
      await expect(arrows).toHaveCount(count);
      for (const one of await arrows.all()) {
        const [mark, text] = await one.evaluate((svg) => [svg, svg.parentElement!].map((el) => getComputedStyle(el).color));
        expect(mark).toBe(text);
        const px = await pixels(page, await box(one));
        expect(px.filter((p) => contrast(p, px[0]!) > 4.5).length).toBeGreaterThan(5);
      }
    });
  }

  for (const { story, name } of [
    { story: "menu--with-disabled-item", name: "Archive" },
    { story: "menu--submenu", name: "Export" },
    { story: "menu--choices", name: "By price" },
    { story: "menu--links", name: "Change the limits" },
  ]) {
    test(`a disabled menu item is grey with all it holds in ${colorScheme} forced colours: ${name} @interaction`, async ({ page }) => {
      await open(page, story);
      const off = page.locator('[role^="menuitem"][aria-disabled="true"]').filter({ hasText: name });
      await expect(off).toBeVisible();
      const grey = await system(page, "GrayText");
      const text = await system(page, "CanvasText");
      expect(String(grey)).not.toBe(String(text));
      // An icon and an edge with colours of their own, as an app may put there.
      await off.evaluate((el) => {
        const style = document.createElement("style");
        style.textContent = "@layer psi.components { .probe { color: rgb(1, 2, 3); outline: 1px solid CanvasText; } }";
        document.head.append(style);
        const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
        svg.setAttribute("class", "probe");
        svg.setAttribute("width", "8");
        svg.setAttribute("height", "8");
        el.append(svg);
      });
      for (const pointer of ["away", "over it"]) {
        if (pointer === "away") await page.mouse.move(990, 790);
        else await off.hover();
        const inks = await off.evaluate((el) =>
          [el, ...el.querySelectorAll("*")].map((part) => getComputedStyle(part).color).concat(getComputedStyle(el.querySelector(".probe")!).outlineColor));
        expect([...new Set(inks)], pointer).toEqual([`rgb(${grey.join(", ")})`]);
      }
      // And so it is painted: nothing in the text's colour, on the menu's ground.
      const drawn = distinct(await pixels(page, await box(off)));
      expect(drawn).toContain(String(grey));
      expect(drawn).toContain(String(await system(page, "Canvas")));
      expect(drawn).not.toContain(String(text));
      // The items that work keep the text's colour.
      const live = page.locator('[role^="menuitem"]:not([aria-disabled="true"], [aria-expanded="true"])').first();
      expect(distinct(await pixels(page, await box(live)))).not.toContain(String(grey));
    });
  }

  const openList = async (page: Page) => {
    const list = page.getByRole("listbox");
    await page.getByRole("combobox").press("ArrowDown");
    await expect(list).toBeVisible();
    return list;
  };

  // Each of these was faded, or in the colour of what works. The pixels say it
  // for every part at once: a colour of the text's, of the theme's or of a fade
  // is off the line from the ground to GrayText, or never gets to its end.
  for (const { what, story, off, count, live, open: opened } of [
    { what: "tab", story: "tabs--with-disabled-tab", off: '[role="tab"][aria-disabled="true"]', count: 1, live: '[role="tab"][aria-selected="false"]:not([aria-disabled="true"])' },
    { what: "tab with a count", story: "tabs--with-counts", off: '[role="tab"][aria-disabled="true"]', count: 3 },
    { what: "tab that is a link", story: "tabs--links", off: '[role="tab"][aria-disabled="true"]', count: 1 },
    { what: "segment", story: "segmentedcontrol--with-disabled-segment", off: '[role="radio"][aria-disabled="true"]', count: 1, live: '[role="radio"][aria-checked="false"]:not([aria-disabled="true"])' },
    { what: "option of a Combobox", story: "combobox--open-single", off: '[role="option"][aria-disabled="true"]', count: 1, live: '[role="option"]:not([aria-disabled="true"], [data-highlighted])', open: true },
    { what: "Checkbox", story: "checkbox--states", off: "label:has(input:disabled)", count: 2, live: "label:has(input:enabled)" },
    { what: "Checkbox that is mixed", story: "checkbox--indeterminate", off: "label:has(input:disabled)", count: 1, live: "label:has(input:enabled)" },
    { what: "Checkbox with a description", story: "checkbox--with-description", off: "label:has(input:disabled)", count: 1 },
    { what: "Radio", story: "radiogroup--in-field", off: "label:has(input:disabled)", count: 1, live: "label:has(input:enabled)" },
    { what: "Radio that is picked", story: "radiogroup--in-field", off: "label:has(input:disabled)", count: 1 },
    { what: "Radio with a description", story: "radiogroup--with-description", off: "label:has(input:disabled)", count: 1 },
    { what: "Switch", story: "switch--states", off: "label:has(input:disabled)", count: 2, live: "label:has(input:enabled)" },
    { what: "FileInput", story: "fileinput--states", off: "div:has(> input[type=file]:disabled)", count: 2, live: "div:has(> input[type=file]:enabled)" },
    { what: "Button", story: "button--aria-disabled", off: '#storybook-root :is(button, a)', count: 17 },
    { what: "IconButton", story: "iconbutton--aria-disabled", off: "#storybook-root button", count: 8 },
    { what: "Chip", story: "chip--disabled", off: "#storybook-root button", count: 3 },
    { what: "Input", story: "input--states", off: "input:disabled", count: 1 },
    { what: "Input with a suffix", story: "input--prefix-and-suffix", off: "[data-psi-input-box]:has(input:disabled)", count: 1 },
    { what: "Textarea", story: "textarea--plain", off: "textarea:disabled", count: 1 },
    { what: "NumberInput", story: "numberinput--states", off: "[data-psi-number-input]:has(input:disabled)", count: 1 },
    { what: "Combobox", story: "combobox--error-and-disabled", off: "[data-psi-combobox]:has(input:disabled)", count: 2 },
    { what: "DatePicker", story: "datepicker--states", off: "[data-psi-input-box]:has(input:disabled)", count: 1 },
    { what: "action of a Card", story: "card--pressable", off: "button:disabled", count: 1 },
  ] as { what: string; story: string; off: string; count: number; live?: string; open?: boolean }[]) {
    test(`a disabled ${what} is grey with all it holds, and not faded, in ${colorScheme} forced colours @interaction`, async ({ page }) => {
      await open(page, story);
      if (opened) await openList(page);
      // No story has these two. The handle to resize by is the browser's drawing.
      if (what === "Textarea") await page.locator("textarea").first().evaluate((el: HTMLTextAreaElement) => { el.disabled = true; el.style.resize = "none"; });
      if (what === "Radio that is picked") await page.locator("input:disabled").evaluate((el: HTMLInputElement) => { el.checked = true; });
      await page.mouse.move(990, 790);
      await page.evaluate(() => Promise.allSettled(document.getAnimations().map((a) => a.finished)));
      const [grey, ground] = [await system(page, "GrayText"), await system(page, "Canvas")];
      // The channel in which the two are furthest apart says how far along a pixel is.
      const widest = [0, 1, 2].reduce((a, b) => (Math.abs(grey[b]! - ground[b]!) > Math.abs(grey[a]! - ground[a]!) ? b : a));
      const between = (p: Rgb) => {
        const share = (p[widest]! - ground[widest]!) / (grey[widest]! - ground[widest]!);
        return p.every((v, i) => Math.abs(v - (ground[i]! + share * (grey[i]! - ground[i]!))) <= 3);
      };
      const parts = page.locator(off).filter({ visible: true });
      await expect(parts).toHaveCount(count);
      for (const part of await parts.all()) {
        const px = await pixels(page, await box(part));
        expect(distinct(px)).toContain(String(grey));
        expect(distinct(px.filter((p) => !between(p)))).toEqual([]);
      }
      if (live) expect(distinct(await pixels(page, await box(page.locator(live).filter({ visible: true }).first())))).not.toContain(String(grey));
    });
  }

  test(`a disabled Button, IconButton and Chip that have focus are not faded in ${colorScheme} forced colours @interaction`, async ({ page }) => {
    for (const story of ["button--aria-disabled", "iconbutton--aria-disabled", "chip--disabled"]) {
      await open(page, story);
      await page.keyboard.press("Tab");
      const focused = page.locator('[aria-disabled="true"]:focus-visible');
      await expect(focused, story).toHaveCount(1);
      expect(await focused.evaluate((el) => getComputedStyle(el).opacity), story).toBe("1");
    }
  });

  test(`a selected segment that is disabled is told from the rest in ${colorScheme} forced colours @interaction`, async ({ page }) => {
    await open(page, "segmentedcontrol--with-disabled-segment");
    const picked = page.locator('[role="radio"][aria-checked="true"]');
    await picked.evaluate((el) => el.setAttribute("aria-disabled", "true"));
    await page.evaluate(() => Promise.allSettled(document.getAnimations().map((a) => a.finished)));
    const at = await box(picked);
    const middle = { x: at.x + 4, y: at.y + at.height / 2, width: 1, height: 1 };
    expect(distinct(await pixels(page, middle))).toEqual([String(await system(page, "GrayText"))]);
    expect(distinct(await pixels(page, at))).toContain(String(await system(page, "Canvas")));
  });

  /** A part filled with one system colour, and everything in it in another. */
  const filled = async (page: Page, part: Locator, within: string, fill = "Highlight", ink = "HighlightText") => {
    await page.evaluate(() => Promise.allSettled(document.getAnimations().map((a) => a.finished)));
    const at = await box(part);
    const [ground] = await pixels(page, { x: at.x + 4, y: at.y + at.height / 2, width: 1, height: 1 });
    expect(String(ground)).toBe(String(await system(page, fill, within)));
    const inks = await part.evaluate((el, name) => {
      const probe = document.createElement("i");
      probe.style.cssText = `forced-color-adjust:none;color:${name}`;
      el.parentElement!.append(probe);
      const wanted = getComputedStyle(probe).color;
      probe.remove();
      return { wanted, drawn: [el, ...el.querySelectorAll("*")].map((one) => getComputedStyle(one).color) };
    }, ink);
    expect([...new Set(inks.drawn)]).toEqual([inks.wanted]);
  };

  test(`the current page of a Pagination is marked in ${colorScheme} forced colours @interaction`, async ({ page }) => {
    const show = (id: string) => page.goto(`/iframe.html?id=data-pagination--${id}&globals=theme:${theme}`, { waitUntil: "networkidle" });
    await page.emulateMedia({ forcedColors: "active", colorScheme, reducedMotion: "reduce" });
    await show("hundred-pages");
    const current = page.locator('nav [aria-current="page"]').filter({ visible: true });
    await expect(current).toHaveCount(1);
    await page.mouse.move(990, 790);
    await filled(page, current, "nav");
    // No other page has it.
    const highlight = String(await system(page, "Highlight", "nav"));
    for (const other of await page.locator("nav button:not([aria-current])").filter({ visible: true }).all()) {
      expect(distinct(await pixels(page, await box(other)))).not.toContain(highlight);
    }
    await current.hover();
    await filled(page, current, "nav");
    // Its ring is a system colour, and not the theme's.
    await page.mouse.move(990, 790);
    await page.keyboard.press("Tab");
    while (!(await current.evaluate((el) => el === document.activeElement))) await page.keyboard.press("Tab");
    const at = await box(current);
    const ring = await pixels(page, { x: at.x + at.width / 2, y: at.y - 6, width: 1, height: 6 });
    expect(distinct(ring)).toContain(String(await system(page, "CanvasText", "nav")));

    // It stays while the next page loads.
    await show("loading");
    const during = await page.evaluate(async () => {
      document.querySelector<HTMLElement>('nav button[aria-label="Next page"]')!.click();
      for (let i = 0; i < 3; i++) await new Promise((done) => requestAnimationFrame(done));
      const el = document.querySelector('nav [aria-current="page"]')!;
      return { off: el.getAttribute("aria-disabled"), background: getComputedStyle(el).backgroundColor };
    });
    expect(during.off).toBe("true");
    expect(during.background).toBe(await page.locator("nav").evaluate((nav) => {
      const probe = document.createElement("i");
      probe.style.cssText = "forced-color-adjust:none;background:Highlight";
      nav.append(probe);
      const colour = getComputedStyle(probe).backgroundColor;
      probe.remove();
      return colour;
    }));
  });

  test(`the option the arrow keys are on is marked in ${colorScheme} forced colours @interaction`, async ({ page }) => {
    await open(page, "combobox--open-single");
    const list = await openList(page);
    await page.mouse.move(990, 790);
    const on = list.locator("[data-highlighted]");
    const highlight = String(await system(page, "Highlight", '[role="listbox"]'));
    // It opens on the picked one, which has a tick. The one before is disabled:
    // the keys reach it, so it has a mark as well, in grey.
    for (const { key, name, disabled } of [
      { key: "ArrowDown", name: "Lisbon" },
      { key: "ArrowUp", name: "Copenhagen" },
      { key: "ArrowUp", name: "Brussels", disabled: true },
      { key: "ArrowUp", name: "Berlin" },
    ]) {
      await page.keyboard.press(key);
      await expect(on).toHaveCount(1);
      await expect(on).toContainText(name);
      if (disabled) await filled(page, on, '[role="listbox"]', "GrayText", "Canvas");
      else await filled(page, on, '[role="listbox"]');
    }
    for (const other of await list.locator('[role="option"]:not([data-highlighted])').all()) {
      expect(distinct(await pixels(page, await box(other)))).not.toContain(highlight);
    }
  });

  test(`a Skeleton is drawn in ${colorScheme} forced colours @interaction`, async ({ page }) => {
    await page.emulateMedia({ forcedColors: "active", colorScheme, reducedMotion: "reduce" });
    for (const { story, part, count } of [
      { story: "block", part: "[data-psi-skeleton]", count: 1 },
      { story: "three-lines", part: "[data-psi-skeleton] > *", count: 3 },
    ]) {
      await page.goto(`/iframe.html?id=feedback-skeleton--${story}&globals=theme:${theme}`, { waitUntil: "networkidle" });
      await expect(page.locator(part)).toHaveCount(count);
      const grey = String(await system(page, "GrayText"));
      for (const one of await page.locator(part).all()) {
        const at = await box(one);
        expect(distinct(await pixels(page, { x: at.x + 8, y: at.y + 2, width: at.width - 16, height: at.height - 4 })), story).toEqual([grey]);
      }
    }
  });

  // In the last two the bar is on the guide line, which must not show through it.
  for (const story of ["navtree--default", "navtree--with-counts", "navtree--menu-tokens", "navtree--guide-line"]) {
    test(`the current page's bar is drawn in ${colorScheme} forced colours: ${story} @interaction`, async ({ page }) => {
      /** Where the bar is, from the middle of the entry: its corners are round. */
      const place = () => page.locator('nav a[aria-current="page"]').evaluate((a) => {
        const at = a.getBoundingClientRect();
        const bar = getComputedStyle(a, "::before");
        return { x: at.x + parseFloat(bar.left), y: at.y + parseFloat(bar.top), width: parseFloat(bar.width), height: parseFloat(bar.height) };
      });
      await open(page, story, false);
      const plain = await place();
      await open(page, story);
      await page.mouse.move(990, 790);
      const bar = await place();
      expect(bar).toEqual(plain);
      const [canvas, text, highlight] = [await system(page, "Canvas", "nav"), await system(page, "CanvasText", "nav"), await system(page, "Highlight", "nav")];
      const middle = { ...bar, y: bar.y + 4, height: bar.height - 8 };
      // One level apart is rounding: Linux mixes two in a gradient. The line showing through is 20 and more.
      const other = (await pixels(page, middle)).filter((p) => p.some((v, i) => Math.abs(v - highlight[i]!) > 1));
      expect(distinct(other)).toEqual([]);
      for (const ground of [canvas, text]) expect(contrast(highlight, ground)).toBeGreaterThan(1.5);
      // Nothing beside it, and no bar on another entry.
      expect(distinct(await pixels(page, { ...middle, x: bar.x + bar.width, width: 2 }))).toEqual([String(canvas)]);
      const others = page.locator('nav a:not([aria-current="page"])').filter({ visible: true });
      for (const entry of await others.all()) expect(distinct(await pixels(page, await box(entry)))).not.toContain(String(highlight));
    });
  }
}

/** The class behind the arrows above: a browser does not force `color` on an
 * svg, so an icon with a colour of its own keeps the theme's. It has to inherit,
 * or name a system colour. This reads the svg's own colour and not its shapes':
 * Chromium reports the theme's `fill` for a shape that it draws forced. */
interface IndexEntry { id: string; type: string }
const index = JSON.parse(
  readFileSync(join(import.meta.dirname, "../storybook-static/index.json"), "utf8"),
) as { entries: Record<string, IndexEntry> };

test.describe("every story", () => {
  test.describe.configure({ mode: "parallel" });
  for (const { id } of Object.values(index.entries).filter((e) => e.type === "story")) {
    test(`${id} has no icon in a colour of the theme's in forced colours @interaction`, async ({ page }) => {
      await page.emulateMedia({ forcedColors: "active", colorScheme: "dark", reducedMotion: "reduce" });
      await page.goto(`/iframe.html?id=${id}&globals=theme:light;vr:true`, { waitUntil: "load" });
      await page.waitForFunction(() =>
        (window as unknown as { __STORYBOOK_PREVIEW__?: { currentRender?: { phase?: string } } })
          .__STORYBOOK_PREVIEW__?.currentRender?.phase === "finished");
      const kept = await page.evaluate(() => {
        const probe = document.createElement("i");
        probe.style.forcedColorAdjust = "none";
        document.body.append(probe);
        const system = ["Canvas", "CanvasText", "LinkText", "VisitedText", "ActiveText", "ButtonFace", "ButtonText", "ButtonBorder",
          "Field", "FieldText", "Highlight", "HighlightText", "SelectedItem", "SelectedItemText", "Mark", "MarkText", "GrayText"].map((name) => {
          probe.style.color = name;
          return getComputedStyle(probe).color;
        });
        probe.remove();
        return [...document.querySelectorAll("svg")]
          .filter((svg) => svg.checkVisibility({ visibilityProperty: true, opacityProperty: true }) && svg.getBoundingClientRect().width > 0)
          .filter((svg) => !system.includes(getComputedStyle(svg).color))
          .map((svg) => `${svg.getAttribute("class")} in ${getComputedStyle(svg).color}`);
      });
      expect(kept).toEqual([]);
    });
  }
});
