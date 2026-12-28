import { test, expect } from "@playwright/test";
import type { Locator, Page } from "@playwright/test";
import { NO_FORCED_COLOURS } from "./engines";

/** D223 — what only a browser can say of Price, a Button's caption, the buy and
 * sell buttons and a Card without its mark: what is cut, what moves, and what
 * reads on what. */

const THEMES = ["light", "dark", "acme", "ember"];
const open = async (page: Page, id: string, theme = "light") => {
  await page.goto(`/iframe.html?id=components-${id}&globals=theme:${theme}`, { waitUntil: "networkidle" });
};
const box = async (el: Locator) => (await el.boundingBox())!;
const css = (el: Locator, name: string) => el.evaluate((e, n) => getComputedStyle(e).getPropertyValue(n), name);
const root = (page: Page) => page.locator("#storybook-root");

test("a price keeps its width as its digits change, and its place as it starts to move @interaction", async ({ page }) => {
  await open(page, "price--in-place");
  const widths = await page.getByTestId("widths").locator("[data-psi-price]").evaluateAll((all) => all.map((e) => e.getBoundingClientRect().width));
  expect(widths).toHaveLength(3);
  for (const width of widths) expect(width).toBeCloseTo(widths[0]!, 1);
  const moves = await page.getByTestId("moves").locator("[data-psi-price]").evaluateAll((all) =>
    all.map((e) => { const r = e.getBoundingClientRect(); return `${r.width.toFixed(1)}x${r.height.toFixed(1)}`; }));
  expect(new Set(moves).size, moves.join(" ")).toBe(1);
});

test("the raised digit is at the top of the pips, at every size, and makes no line taller @interaction", async ({ page }) => {
  await open(page, "price--sizes-and-decimals");
  const seen = await root(page).locator("[class*='_raised_']").evaluateAll((all) => all.map((raised) => {
    const small = raised.firstElementChild!;
    const figure = raised.parentElement!;
    const cap = (el: Element) => {
      const ctx = document.createElement("canvas").getContext("2d")!;
      const s = getComputedStyle(el);
      // Firefox on Linux gives whole pixels, so it is measured large.
      ctx.font = `${s.fontWeight} 1000px ${s.fontFamily}`;
      return (ctx.measureText("H").actualBoundingBoxAscent * parseFloat(s.fontSize)) / 1000;
    };
    return {
      up: -(parseFloat(getComputedStyle(raised).top) + parseFloat(getComputedStyle(small).top)),
      caps: cap(figure) - cap(small),
      price: figure.parentElement!.getBoundingClientRect().height,
      line: parseFloat(getComputedStyle(figure).lineHeight),
    };
  }));
  expect(seen).toHaveLength(9);
  for (const { up, caps, price, line } of seen) {
    expect(Math.abs(up - caps)).toBeLessThan(1);
    expect(price).toBeCloseTo(line, 0);
  }
});

test("the triangle is at the middle of the large digits @interaction", async ({ page }) => {
  await open(page, "price--states");
  const off = await root(page).locator("[class*='_move_']").evaluateAll((all) => all.map((move) => {
    const ctx = document.createElement("canvas").getContext("2d")!;
    const s = getComputedStyle(move.parentElement!);
    ctx.font = `${s.fontWeight} 1000px ${s.fontFamily}`;
    const cap = (ctx.measureText("H").actualBoundingBoxAscent * parseFloat(s.fontSize)) / 1000;
    const { verticalAlign, height } = getComputedStyle(move);
    return parseFloat(verticalAlign) + parseFloat(height) / 2 - cap / 2;
  }));
  expect(off.length).toBeGreaterThan(1);
  for (const by of off) expect(Math.abs(by)).toBeLessThan(1);
});

test("a price reads left to right in a right-to-left page, and is struck whole @interaction", async ({ page }) => {
  await open(page, "price--in-place");
  const rtl = page.getByTestId("rtl");
  const [lead, raised] = [await box(rtl.locator("[class*='_small_']").first()), await box(rtl.locator("[class*='_raised_']"))];
  expect(lead.x + lead.width).toBeLessThan(raised.x);
  expect((await box(rtl.locator("svg"))).x).toBeLessThan(lead.x);
  // One line, across the large digits, the small ones and the raised one.
  const across = await page.getByTestId("struck").locator("[class*='_figure_']").evaluate((figure) => {
    const line = getComputedStyle(figure, "::before");
    const cap = (el: Element) => {
      const ctx = document.createElement("canvas").getContext("2d")!;
      const s = getComputedStyle(el);
      // Firefox on Linux gives whole pixels, so it is measured large.
      ctx.font = `${s.fontWeight} 1000px ${s.fontFamily}`;
      return (ctx.measureText("8").actualBoundingBoxAscent * parseFloat(s.fontSize)) / 1000;
    };
    // A mark on the baseline, for the time of the reading.
    const foot = Object.assign(document.createElement("i"), { style: "display:inline-block" });
    figure.append(foot);
    const above = foot.getBoundingClientRect().bottom - figure.getBoundingClientRect().top - parseFloat(line.top);
    foot.remove();
    const small = cap(figure.querySelector("[class*='_small_']")!);
    return { style: line.borderTopStyle, above, small, raisedFoot: cap(figure) - small };
  });
  expect(across.style).toBe("solid");
  expect(across.above).toBeLessThan(across.small);
  expect(across.above).toBeGreaterThan(across.raisedFoot);
});

test("a button never cuts its price: it is as wide as the price, and the caption gives way @interaction", async ({ page }) => {
  await open(page, "button--caption");
  for (const button of await page.getByTestId("narrow").getByRole("button").all()) {
    const [outer, price] = [await box(button), await box(button.locator("[data-psi-price]"))];
    expect(price.x).toBeGreaterThanOrEqual(outer.x);
    expect(price.x + price.width).toBeLessThanOrEqual(outer.x + outer.width + 0.5);
    expect(outer.width).toBeGreaterThan(72);
    // Nothing around the price clips it.
    const clipped = await button.locator("[data-psi-price]").evaluate((e) => {
      const out: string[] = [];
      for (let at = e.parentElement!; at.tagName !== "BUTTON"; at = at.parentElement!) {
        if (at.scrollWidth > at.clientWidth && getComputedStyle(at).overflow !== "visible") out.push(at.className);
      }
      return out;
    });
    expect(clipped).toEqual([]);
  }
  const caption = page.getByTestId("narrow").locator("[class*='_caption_']");
  const line = parseFloat(await css(caption, "line-height"));
  expect((await box(caption)).height).toBeCloseTo(line, 0);
  expect(await caption.evaluate((e) => e.scrollHeight)).toBeGreaterThan(line);
  // With room for it, the caption is whole.
  const wide = page.getByTestId("wide").locator("[class*='_caption_']");
  expect(await wide.evaluate((e) => e.scrollHeight - e.clientHeight)).toBeLessThanOrEqual(1);
  expect((await box(page.getByTestId("wide").getByRole("button"))).width).toBeCloseTo(320, 0);
});

test("two lines make a button as tall as they are, at least its size, a link as well as a button @interaction", async ({ page }) => {
  await open(page, "button--caption");
  const heights = await page.getByRole("button", { name: "From Berlin" }).evaluateAll((all) => all.map((e) => e.getBoundingClientRect().height));
  // 4 + 16 + the label's line + 4.
  expect(heights).toEqual([40, 44, 48, 52]);
  const link = await box(page.getByRole("link", { name: /^Last/ }));
  const button = await box(page.getByRole("button", { name: /^Pay by card/ }));
  expect(Math.abs(link.height - button.height)).toBeLessThanOrEqual(2);
});

test("a buy or sell button is as large busy as not, and shows no price then @interaction", async ({ page }) => {
  await open(page, "button--buy-and-sell");
  const priced = page.getByRole("button", { name: /^Sell EUR/ });
  const [rest, , busy] = await priced.all();
  const move = await rest!.locator("svg").evaluate((e) => e.getBoundingClientRect().width + parseFloat(getComputedStyle(e).marginInlineEnd));
  expect((await box(rest!)).width - move).toBeCloseTo((await box(busy!)).width, 0);
  expect((await box(rest!)).height).toBe((await box(busy!)).height);
  expect(await css(busy!.locator("[class*='_lines_']"), "opacity")).toBe("0");
});

/** Every text in the button, and a Price's triangle, against what is painted
 * behind it, as the browser computed them. */
const reads = (button: Locator) => button.evaluate((el) => {
  const ctx = Object.assign(document.createElement("canvas"), { width: 1, height: 1 }).getContext("2d", { willReadFrequently: true })!;
  const over = (layers: string[]) => {
    ctx.clearRect(0, 0, 1, 1);
    for (const layer of layers) { ctx.fillStyle = layer; ctx.fillRect(0, 0, 1, 1); }
    return [...ctx.getImageData(0, 0, 1, 1).data].slice(0, 3);
  };
  const luminance = (px: number[]) => {
    const [r, g, b] = px.map((v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4)) as [number, number, number];
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const ground = ["#fff"];
  const chain: Element[] = [];
  for (let at: Element | null = el; at; at = at.parentElement) chain.unshift(at);
  for (const at of chain) ground.push(getComputedStyle(at).backgroundColor);
  const ratio = (mark: Element) => {
    const [a, b] = [luminance(over([...ground, getComputedStyle(mark).color])), luminance(over(ground))].sort((x, y) => y - x) as [number, number];
    return (a + 0.05) / (b + 0.05);
  };
  const texts = [el, ...el.querySelectorAll("span:not(.psi-sr-only)")].map(ratio);
  return { text: Math.min(...texts), mark: Math.min(99, ...[...el.querySelectorAll("path")].map(ratio)), ground: over(ground).join() };
});

test("a buy or sell button reads at rest, hovered and pressed, in every theme and direction @interaction", async ({ page }) => {
  for (const theme of THEMES) {
    await open(page, "button--buy-and-sell", theme);
    await page.addStyleTag({ content: "*{transition:none!important}" });
    for (const direction of ["green-up", "red-up", "blue-up"]) {
      await page.evaluate((d) => { document.documentElement.dataset.psiDirection = d; }, direction);
      for (const name of [/^Sell EUR/, /^Buy EUR/]) {
        const button = page.getByRole("button", { name }).first();
        const grounds = new Set<string>();
        const check = async (state: string) => {
          const { text, mark, ground } = await reads(button);
          const at = `${theme} ${direction} ${name} ${state}`;
          expect(text, at).toBeGreaterThanOrEqual(4.5);
          expect(mark, at).toBeGreaterThanOrEqual(3);
          grounds.add(ground);
        };
        await page.mouse.move(0, 0);
        await check("rest");
        await button.hover();
        await check("hover");
        await page.mouse.down();
        await check("pressed");
        await page.mouse.up();
        expect(grounds.size, "each state has a fill of its own").toBe(3);
      }
    }
  }
});

test("a price's triangle takes the button's colour on a strong fill only @interaction", async ({ page }) => {
  await open(page, "button--caption");
  const colours = async (name: RegExp, role: "button" | "link" = "button") => {
    const el = page.getByRole(role, { name }).first();
    return [await css(el, "color"), await css(el.locator("[class*='_figure_']"), "color"), await css(el.locator("[data-psi-price] svg"), "color")];
  };
  expect(new Set(await colours(/^Pay by card/)).size).toBe(1);
  expect(new Set(await colours(/^Last/, "link")).size).toBe(1);
  await open(page, "button--buy-and-sell");
  const [label, figure, mark] = await colours(/^Buy EUR/);
  expect(figure).toBe(label);
  expect(mark).not.toBe(label);
});

test("the large digits are in the page's text colour on a buy or sell button, and nowhere else @interaction", async ({ page }) => {
  const pips = root(page).locator("[class*='_pips_']");
  const inkOf = (el: Locator) => css(el, "color");
  await open(page, "button--buy-and-sell");
  const text = await page.evaluate(() => {
    const probe = document.body.appendChild(Object.assign(document.createElement("i"), { style: "color:var(--psi-fg-primary)" }));
    const { color } = getComputedStyle(probe);
    probe.remove();
    return color;
  });
  for (const name of [/^Sell EUR/, /^Buy EUR/]) {
    const button = page.getByRole("button", { name }).first();
    expect(await inkOf(button.locator("[class*='_pips_']"))).toBe(text);
    expect(await inkOf(button.locator("[class*='_small_']").first())).toBe(await inkOf(button));
  }
  // What a theme with a label of its own gets.
  await page.addStyleTag({ content: ":root{--psi-price-buy-pip-fg:currentColor}" });
  const buy = page.getByRole("button", { name: /^Buy EUR/ }).first();
  expect(await inkOf(buy.locator("[class*='_pips_']"))).toBe(await inkOf(buy));
  for (const story of ["button--caption", "price--states"]) {
    await open(page, story);
    const elsewhere = pips.locator("visible=true").and(page.locator(":not([data-variant='buy'] *, [data-variant='sell'] *)"));
    expect(await elsewhere.count()).toBeGreaterThan(1);
    for (const el of await elsewhere.all()) expect(await inkOf(el)).toBe(await inkOf(el.locator("..")));
  }
  await open(page, "price--tiles-in-one-colour");
  await expect(root(page).locator("[data-psi-price]").first()).toBeVisible();
  await expect(pips).toHaveCount(0);
});

test("a card chosen without its mark keeps its size, and its edge is thicker @interaction", async ({ page }) => {
  await open(page, "card--selected-without-mark");
  const cards = root(page).locator("[class*='_card_']");
  const sizes = await cards.evaluateAll((all) => all.map((e) => { const r = e.getBoundingClientRect(); return `${r.width.toFixed(1)}x${r.height}`; }));
  expect(new Set(sizes).size).toBe(1);
  // The corner is free: the button there is as far from the edge as the text is.
  const [card, button] = [await box(cards.first()), await box(cards.first().getByRole("button", { name: "Remove" }))];
  expect(card.x + card.width - (button.x + button.width)).toBeCloseTo(17, 0);
  expect(await css(cards.first(), "box-shadow")).toContain("0px 0px 0px 2px");
  await cards.first().hover({ position: { x: 4, y: 4 } });
  expect(await css(cards.first(), "box-shadow")).toContain("0px 0px 0px 3px");
  await expect(cards.first().getByRole("button", { name: "EUR/USD" })).toHaveAttribute("aria-pressed", "true");
});

test("in forced colours the chosen card, a stale price and the triangle are still drawn @interaction", async ({ page, browserName }) => {
  test.skip(browserName === "webkit", NO_FORCED_COLOURS);
  await page.emulateMedia({ forcedColors: "active" });
  await open(page, "card--selected-without-mark");
  const line = await root(page).locator("[class*='_unmarked_']").evaluate((e) => {
    const s = getComputedStyle(e, "::after");
    return [s.content, s.outlineWidth, s.outlineStyle];
  });
  expect(line).toEqual(['""', "2px", "solid"]);
  await open(page, "price--states");
  expect(await root(page).locator("[class*='_stale_'] [class*='_figure_']").evaluate((e) => getComputedStyle(e, "::after").borderBottomStyle)).toBe("dashed");
  const up = root(page).locator("[data-psi-price]").first();
  expect(await css(up.locator("svg"), "color")).toBe(await css(up.locator("[class*='_figure_']"), "color"));
});
