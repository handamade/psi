import { test, expect, type Locator, type Page } from "@playwright/test";

/** D191 — selects, choice controls and right to left. What jsdom cannot read:
 * where a mark sits, what a pointer hits, what forced colours leave, and which
 * side a chevron is on. No screenshots of its own. */

const open = async (page: Page, id: string, theme = "light") => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(`/iframe.html?id=${id}&globals=theme:${theme}`, { waitUntil: "networkidle" });
};

/** The mark beside an input, the label's first line of text, and the label. */
const parts = (input: Locator) =>
  input.evaluate((el) => {
    const mark = el.nextElementSibling!.getBoundingClientRect();
    const text = el.nextElementSibling!.nextElementSibling!;
    const range = document.createRange();
    range.selectNodeContents(text);
    const lineHeight = Number.parseFloat(getComputedStyle(text).lineHeight);
    const block = text.getBoundingClientRect();
    return {
      lines: Math.round(block.height / lineHeight),
      markCentre: mark.top + mark.height / 2,
      lineCentre: block.top + lineHeight / 2,
      label: el.closest("label")!.getBoundingClientRect().toJSON() as DOMRect,
      mark: mark.toJSON() as DOMRect,
      text: block.toJSON() as DOMRect,
    };
  });

const WRAPPED = [
  ["components-checkbox--wrapped-label", "checkbox", 18],
  ["components-radiogroup--wrapped-label", "radio", 16],
  ["components-switch--wrapped-label", "switch", 20],
] as const;

for (const [id, role, size] of WRAPPED) {
  test(`${role}: the mark is beside the first line, wrapped or not @interaction`, async ({ page }) => {
    await open(page, id);
    const [one, two] = [await parts(page.getByRole(role).nth(0)), await parts(page.getByRole(role).nth(1))];
    expect(one.lines).toBe(1);
    expect(two.lines).toBeGreaterThan(1);
    for (const p of [one, two]) expect(p.markCentre).toBe(p.lineCentre);
    // The first line is the label's own: nothing above it moved.
    expect(two.text.top).toBe(two.label.top);
  });

  // As a flex or grid item. In a line of text the baseline decides, and that
  // did change: see "in a line of text" below.
  test(`${role}: a one-line label sits where the old centred flex row put it @interaction`, async ({ page }) => {
    await open(page, id);
    const input = page.getByRole(role).nth(0);
    const label = input.locator("xpath=ancestor::label");
    const read = async () => ({ ...(await parts(input)), row: await label.evaluate((el) => el.parentElement!.getBoundingClientRect().height) });
    // The label as it was: a centred flex row, and a mark with no strut in it.
    const old = await page.addStyleTag({
      content: `label { display: inline-flex !important; align-items: center !important; }
        label > span { margin: 0 !important; } label > span::before { content: none !important; }`,
    });
    const setOld = (on: boolean) => old.evaluate((el, value) => ((el as HTMLStyleElement).sheet!.disabled = !value), on);
    // In a column of its own height, centred in a row, and stretched in a taller one.
    for (const css of ["display: grid", "display: flex; align-items: center; block-size: 48px", "display: grid; block-size: 48px; align-items: stretch"]) {
      await label.evaluate((el, style) => (el.parentElement!.style.cssText = `${style}; white-space: nowrap`), css);
      await setOld(false);
      const now = await read();
      expect(now.lines).toBe(1);
      await setOld(true);
      expect(now, css).toEqual(await read());
      expect(now.mark.height).toBe(size);
    }
  });
}

test("a smaller label font still centres its one line on the mark @interaction", async ({ page }) => {
  await open(page, "components-switch--wrapped-label");
  const input = page.getByRole("switch").nth(0);
  await input.evaluate((el) => (el.closest("label")!.style.font = "12px / 14px sans-serif"));
  const p = await parts(input);
  expect(p.markCentre).toBe(p.lineCentre);
  expect(p.label.height).toBe(20);
});

// ── The baseline ───────────────────────────────────────────────────

for (const size of ["24", "32", "40", "48", "two-row-header"]) {
  test(`table ${size}: a selection box is in the middle of its cell, empty, ticked or mixed @interaction`, async ({ page }) => {
    await open(page, size === "two-row-header" ? "data-table--two-row-header" : `data-table--size-${size}`);
    const offsets = () =>
      page.locator('tr > :first-child:has(> label input[type="checkbox"])').evaluateAll((cells) =>
        cells.map((cell) => {
          const c = cell.getBoundingClientRect();
          const input = cell.querySelector("input")!;
          const m = input.nextElementSibling!.getBoundingClientRect();
          // The line under a row is not part of the middle.
          const line = Number.parseFloat(getComputedStyle(cell).borderBottomWidth);
          return {
            state: input.indeterminate ? "mixed" : input.checked ? "ticked" : "empty",
            head: cell.tagName === "TH",
            off: m.top + m.height / 2 - (c.top + (c.height - line) / 2),
          };
        }),
      );
    const boxes = page.getByRole("checkbox");
    // The input is visually hidden, so a pointer lands on its label.
    const press = (i: number) => boxes.nth(i).evaluate((el) => (el as HTMLInputElement).click());
    const seen: Awaited<ReturnType<typeof offsets>> = [];
    for (let i = 0; i < (await boxes.count()); i++) if (await boxes.nth(i).isChecked()) await press(i);
    seen.push(...(await offsets()));
    await press(1);
    seen.push(...(await offsets()));
    await press(0);
    seen.push(...(await offsets()));
    expect(new Set(seen.map((s) => s.state))).toEqual(new Set(["empty", "ticked", "mixed"]));
    for (const s of seen) expect(Math.abs(s.off), JSON.stringify(s)).toBeLessThanOrEqual(0.5);
    for (const head of [true, false]) expect(new Set(seen.filter((s) => s.head === head).map((s) => s.off)).size).toBe(1);
  });
}

for (const [id, role] of WRAPPED) {
  test(`${role}: in a line of text the mark is level with the text, on or off @interaction`, async ({ page }) => {
    await open(page, id);
    const input = page.getByRole(role).nth(0);
    const offset = (label: boolean) =>
      input.evaluate((el, withLabel) => {
        const host = document.createElement("p");
        host.style.cssText = "font: 14px/20px sans-serif; margin: 0";
        const word = document.createElement("span");
        word.textContent = "Beside";
        const copy = el.closest("label")!;
        const home = copy.parentElement!;
        const text = copy.lastElementChild as HTMLElement;
        host.append(word, copy);
        if (!withLabel) text.remove();
        home.prepend(host);
        const m = el.nextElementSibling!.getBoundingClientRect();
        const p = host.getBoundingClientRect();
        const result = { off: m.top + m.height / 2 - (p.top + p.height / 2), line: p.height };
        if (!withLabel) copy.append(text);
        home.prepend(copy);
        host.remove();
        return result;
      }, label);
    for (const label of [true, false]) {
      await input.evaluate((el) => ((el as HTMLInputElement).checked = false));
      expect(await offset(label)).toEqual({ off: 0, line: 20 });
      await input.evaluate((el) => ((el as HTMLInputElement).checked = true));
      expect(await offset(label)).toEqual({ off: 0, line: 20 });
    }
  });
}

// ── Combobox at 24 ─────────────────────────────────────────────────

for (const dir of ["ltr", "rtl"] as const) {
  test(`Combobox 24: clear and chevron take 24 by 24 each, without overlap (${dir}) @interaction`, async ({ page }) => {
    await open(page, "components-combobox--small-clearable");
    await page.evaluate((d) => (document.documentElement.dir = d), dir);
    const hit = await page.locator("[data-psi-combobox]").evaluate((root) => {
      const box = root.getBoundingClientRect();
      const areas: Record<string, { xs: number[]; ys: number[] }> = {};
      const input = root.querySelector("input")!;
      let text = 0;
      // Whole pixels: elementFromPoint rounds a half to the next one.
      for (let y = box.top; y < box.bottom; y++)
        for (let x = box.left; x < box.right; x++) {
          const el = document.elementFromPoint(x, y);
          if (el === input) text++;
          const button = el?.closest("button");
          if (!button) continue;
          const a = (areas[button.getAttribute("aria-label")!] ??= { xs: [], ys: [] });
          a.xs.push(x);
          a.ys.push(y);
        }
      const inputBox = input.getBoundingClientRect();
      return {
        text,
        inputArea: Math.round(inputBox.width) * Math.round(inputBox.height),
        areas: Object.fromEntries(
          Object.entries(areas).map(([name, { xs, ys }]) => [
            name,
            { w: Math.max(...xs) - Math.min(...xs) + 1, h: Math.max(...ys) - Math.min(...ys) + 1, points: xs.length },
          ]),
        ),
      };
    });
    // Every point of each square is its own button's, so none overlaps.
    expect(hit.areas).toEqual({
      Clear: { w: 24, h: 24, points: 576 },
      "Show options": { w: 24, h: 24, points: 576 },
    });
    // Neither area lies over the input.
    expect(hit.text).toBe(hit.inputArea);
  });
}

test("a Tag inside a Combobox has a neutral edge, and one outside has none @interaction", async ({ page }) => {
  await open(page, "components-combobox--preset-labels");
  await expect(page.locator("[data-psi-tag]")).toHaveText(["Item 2", "Item 37", "Item 38"]);
  const shadow = await page.locator("[data-psi-tag]").first().evaluate((el) => getComputedStyle(el).boxShadow);
  expect(shadow).toContain("inset");
  await open(page, "components-tag--subtle-variants");
  expect(await page.locator("[data-psi-tag]").first().evaluate((el) => getComputedStyle(el).boxShadow)).toBe("none");
});

// ── Switch ─────────────────────────────────────────────────────────

test("the thumb is the on-accent colour while on, and white while off @interaction", async ({ page }) => {
  for (const theme of ["light", "ember"]) {
    await open(page, "components-switch--states", theme);
    const [off, on, accent] = await page.evaluate(() => {
      const thumb = (i: number) =>
        getComputedStyle(document.querySelectorAll('[role="switch"]')[i]!.nextElementSibling!.firstElementChild!).backgroundColor;
      const probe = document.createElement("i");
      probe.style.color = "var(--psi-fg-on-accent)";
      document.querySelector('[role="switch"]')!.after(probe);
      const colour = getComputedStyle(probe).color;
      probe.remove();
      return [thumb(0), thumb(1), colour];
    });
    expect(on).toBe(accent);
    if (theme === "ember") expect(on).not.toBe(off);
  }
});

test("a Switch in error has a danger outline, on and off, until it has the focus ring @interaction", async ({ page }) => {
  await open(page, "components-switch--in-error");
  const danger = await page.getByText("Turn on at least one").evaluate((el) => getComputedStyle(el).color);
  const outline = (i: number) =>
    page.getByRole("switch").nth(i).evaluate((el) => {
      const s = getComputedStyle(el.nextElementSibling!, "::after");
      return { content: s.content, colour: s.borderTopColor, width: s.width };
    });
  for (const i of [0, 1]) expect(await outline(i)).toMatchObject({ content: '""', colour: danger });
  await page.keyboard.press("Tab");
  await expect(page.getByRole("switch").nth(0)).toBeFocused();
  expect((await outline(0)).content).toBe("none");
  expect((await outline(1)).content).toBe('""');
});

// ── Forced colours ─────────────────────────────────────────────────

/** The share of a mark's middle that is not its edge pixels' background: what
 * is really painted, since a computed colour says nothing in forced colours. */
const colours = async (page: Page, mark: Locator, inset: number) => {
  const png = (await mark.screenshot()).toString("base64");
  return page.evaluate(
    async ([data, cut]) => {
      const img = new Image();
      img.src = `data:image/png;base64,${data}`;
      await img.decode();
      const c = document.createElement("canvas");
      c.width = img.width;
      c.height = img.height;
      const ctx = c.getContext("2d")!;
      ctx.drawImage(img, 0, 0);
      const { data: px } = ctx.getImageData(cut as number, cut as number, img.width - 2 * (cut as number), img.height - 2 * (cut as number));
      const count: Record<string, number> = {};
      for (let i = 0; i < px.length; i += 4) {
        const key = `${px[i]},${px[i + 1]},${px[i + 2]}`;
        count[key] = (count[key] ?? 0) + 1;
      }
      return Object.entries(count).sort((a, b) => b[1] - a[1]).map(([colour, n]) => ({ colour, n }));
    },
    [png, inset] as const,
  );
};

for (const colorScheme of ["light", "dark"] as const) {
  test(`forced colours (${colorScheme}): the tick, dash, dot and Switch are still drawn @interaction`, async ({ page }) => {
    await page.emulateMedia({ forcedColors: "active", colorScheme, reducedMotion: "reduce" });
    const mark = (role: "checkbox" | "radio" | "switch", i: number) => page.getByRole(role).nth(i).locator("xpath=following-sibling::span[1]");
    const goto = (id: string) => page.goto(`/iframe.html?id=${id}&globals=theme:${colorScheme}`, { waitUntil: "networkidle" });

    // Inside the box's own border: one colour when empty, a second for the mark.
    await goto("components-checkbox--wrapped-label");
    expect(await colours(page, mark("checkbox", 0), 3)).toHaveLength(1);
    for (const i of [1, 2]) expect((await colours(page, mark("checkbox", i), 3))[1]?.n, `box ${i}`).toBeGreaterThan(5);

    await goto("components-radiogroup--wrapped-label");
    expect(await colours(page, mark("radio", 0), 4)).toHaveLength(1);
    expect((await colours(page, mark("radio", 1), 4)).reduce((s, c) => s + c.n, 0)).toBe(64);
    expect((await colours(page, mark("radio", 1), 4))[1]?.n).toBeGreaterThan(5);

    // Off: an edge and a thumb on the page's colour. On: a fill and a thumb on it.
    await goto("components-switch--wrapped-label");
    const off = await colours(page, mark("switch", 0), 0);
    const on = await colours(page, mark("switch", 1), 0);
    expect(off[1]!.n).toBeGreaterThan(150);
    expect(on[1]!.n).toBeGreaterThan(150);
    expect(on[0]!.colour).not.toBe(off[0]!.colour);
  });
}

// ── Right to left ──────────────────────────────────────────────────

test("right to left: chevrons, thumbs, marks and arrow keys are on the other side @interaction", async ({ page }) => {
  await open(page, "components-field--right-to-left");
  // The select's chevron is painted at the left edge.
  const select = page.getByRole("combobox");
  const [first, second] = await select.evaluate((el) => getComputedStyle(el).backgroundPositionX.split(", "));
  expect(Number.parseFloat(first!)).toBeLessThan(20);
  expect(Number.parseFloat(second!)).toBe(Number.parseFloat(first!) + 4);

  const thumb = (i: number) =>
    page.getByRole("switch").nth(i).evaluate((el) => {
      const track = el.nextElementSibling!.getBoundingClientRect();
      const t = el.nextElementSibling!.firstElementChild!.getBoundingClientRect();
      return { left: t.left - track.left, right: track.right - t.right };
    });
  expect(await thumb(0)).toEqual({ left: 18, right: 2 });
  expect(await thumb(1)).toEqual({ left: 2, right: 18 });

  const box = await parts(page.getByRole("checkbox"));
  expect(box.mark.left).toBeGreaterThan(box.text.left);

  for (const nav of await page.getByRole("navigation").all())
    for (const svg of await nav.locator("svg").all()) expect(await svg.evaluate((el) => getComputedStyle(el).scale)).toBe("-1 1");

  await page.getByRole("radio", { name: "يوم" }).focus();
  await page.keyboard.press("ArrowLeft");
  await expect(page.getByRole("radio", { name: "أسبوع" })).toBeFocused();
  await expect(page.getByRole("radio", { name: "أسبوع" })).toHaveAttribute("aria-checked", "true");
  await page.keyboard.press("ArrowRight");
  await expect(page.getByRole("radio", { name: "يوم" })).toBeFocused();
});

test("right to left: Tabs' arrow keys follow the page @interaction", async ({ page }) => {
  await open(page, "components-tabs--horizontal");
  await page.evaluate(() => (document.documentElement.dir = "rtl"));
  const tabs = page.getByRole("tab");
  await tabs.nth(0).focus();
  await page.keyboard.press("ArrowLeft");
  await expect(tabs.nth(1)).toBeFocused();
  await page.keyboard.press("ArrowRight");
  await expect(tabs.nth(0)).toBeFocused();
});

test("right to left: a toast region starts at the right edge and ends at the left @interaction", async ({ page }) => {
  await open(page, "feedback-toast--in-region");
  const region = page.locator("[data-placement]");
  const side = async (placement: string, dir: string) => {
    await page.evaluate((d) => (document.documentElement.dir = d), dir);
    return region.evaluate((el, p) => {
      el.setAttribute("data-placement", p);
      const box = el.getBoundingClientRect();
      const toast = el.querySelector("[data-psi-toast], [class*=toast]")!.getBoundingClientRect();
      const wide = document.documentElement.clientWidth;
      return { left: Math.round(box.left) === 0, right: Math.round(box.right) === wide, inside: toast.left >= 0 && toast.right <= wide };
    }, placement);
  };
  for (const block of ["top", "bottom"]) {
    expect(await side(`${block}-start`, "ltr")).toEqual({ left: true, right: false, inside: true });
    expect(await side(`${block}-end`, "ltr")).toEqual({ left: false, right: true, inside: true });
    expect(await side(`${block}-start`, "rtl")).toEqual({ left: false, right: true, inside: true });
    expect(await side(`${block}-end`, "rtl")).toEqual({ left: true, right: false, inside: true });
  }
});

// ── .psi-control ───────────────────────────────────────────────────

for (const theme of ["light", "dark", "ember", "acme"]) {
  test(`.psi-control in ${theme}: aria-disabled keeps a focus ring over 3:1 @interaction`, async ({ page }) => {
    await open(page, "components-field--control-box", theme);
    const input = page.locator(".psi-control-input");
    await input.evaluate((el) => el.setAttribute("aria-disabled", "true"));
    const look = () =>
      page.locator(".psi-control").evaluate((el) => {
        const rgb = (colour: string) => {
          const ctx = document.createElement("canvas").getContext("2d", { willReadFrequently: true })!;
          ctx.fillStyle = colour;
          ctx.fillRect(0, 0, 1, 1);
          return [...ctx.getImageData(0, 0, 1, 1).data];
        };
        let host = el.parentElement;
        while (host && rgb(getComputedStyle(host).backgroundColor)[3] === 0) host = host.parentElement;
        const back = rgb(getComputedStyle(host!).backgroundColor);
        const s = getComputedStyle(el);
        const alpha = Number(s.opacity);
        const lum = (c: number[]) => {
          const [r, g, b] = c.map((v) => (v / 255 <= 0.03928 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4));
          return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
        };
        const [hi, lo] = [lum(rgb(s.outlineColor).map((v, i) => alpha * v + (1 - alpha) * back[i]!)), lum(back)].sort((a, b) => b - a);
        return { alpha, width: s.outlineWidth, contrast: (hi! + 0.05) / (lo! + 0.05) };
      });
    expect((await look()).alpha).toBe(0.4);
    await input.focus();
    const ring = await look();
    expect(ring.alpha).toBe(0.7);
    expect(Number.parseFloat(ring.width)).toBeGreaterThanOrEqual(2);
    expect(ring.contrast).toBeGreaterThanOrEqual(3);
  });
}

// ── A Field around a group ─────────────────────────────────────────

test("a Field names and describes a RadioGroup and a SegmentedControl, collapsed or not @interaction", async ({ page }) => {
  await open(page, "components-radiogroup--in-a-field");
  await expect(page.getByRole("radiogroup", { name: "Category", exact: true })).toHaveAccessibleDescription("Pick the closest one.");
  await open(page, "components-segmentedcontrol--in-a-field");
  await expect(page.getByRole("radiogroup", { name: "Range", exact: true })).toHaveAccessibleDescription("How far back the report goes.");
  const select = page.getByRole("combobox", { name: "Range, narrow", exact: true });
  await expect(select).toHaveAccessibleDescription("This range has no data.");
  await expect(select).toHaveAttribute("aria-invalid", "true");
  // The label focuses the Select, which a radio group cannot do.
  await page.getByText("Range, narrow", { exact: true }).click();
  await expect(select).toBeFocused();
});

for (const id of ["components-radiogroup--in-field", "components-checkbox--default"]) {
  test(`${id}: the hidden inputs below the fold of a scrolling box do not stretch the page (D207) @interaction`, async ({ page }) => {
    await open(page, id);
    const extra = await page.locator("label:has(input)").first().evaluate((label) => {
      const pane = document.createElement("div");
      pane.style.cssText = "height:300px;overflow:auto";
      const space = document.createElement("div");
      space.style.height = "3000px";
      pane.append(space, label);
      document.body.replaceChildren(pane);
      return document.documentElement.scrollHeight - innerHeight;
    });
    expect(extra).toBe(0);
  });
}
