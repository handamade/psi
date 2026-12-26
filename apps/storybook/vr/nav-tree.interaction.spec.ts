import { test, expect } from "@playwright/test";
import type { Page } from "@playwright/test";

/** D96 — a NavTree link with `aria-current="true"` is marked as the entry the
 * current screen sits under: medium weight and the current colour, with no
 * surface and no inline-start bar, which stay the marks of `page`.
 *
 * jsdom does no layout or cascade, so the unit tests read the rules; this
 * reads what the browser computes. Before D96 the link computed exactly like
 * its plain siblings. No screenshots. */

const story = (id: string) => `/iframe.html?id=${id}&globals=theme:light`;

test("a link marked aria-current=true reads as the parent of the current screen @interaction", async ({ page }) => {
  await page.goto(story("components-navtree--parent-current"), { waitUntil: "networkidle" });
  const computed = (name: string) =>
    page.getByRole("link", { name }).evaluate((el) => {
      const cs = getComputedStyle(el);
      const before = getComputedStyle(el, "::before");
      return { weight: cs.fontWeight, color: cs.color, background: cs.backgroundColor, before: before.content };
    });
  const parent = await computed("Customers");
  const plain = await computed("Overview");
  expect(plain.weight).toBe("400");
  expect(parent.weight).toBe("500");
  expect(parent.color).not.toBe(plain.color);
  expect(parent.background).toBe("rgba(0, 0, 0, 0)");
  expect(parent.before).toBe("none");
});

/** D124 — the browser joins the count to the link's name with a space, sizes
 * the icon by the token (16) and pushes the count to the inline end. */
test("an entry's icon is 16px and its count joins the name at the row's end @interaction", async ({ page }) => {
  await page.goto(story("components-navtree--with-counts"), { waitUntil: "networkidle" });
  const link = page.getByRole("link", { name: "Cards 238" });
  await expect(link).toBeVisible();
  const box = await link.evaluate((el) => {
    const svg = el.querySelector("svg")!.getBoundingClientRect();
    const count = el.lastElementChild!.getBoundingClientRect();
    const a = el.getBoundingClientRect();
    const pad = parseFloat(getComputedStyle(el).paddingInlineEnd);
    return { w: svg.width, h: svg.height, countEnd: count.right, linkEnd: a.right - pad };
  });
  expect(box.w).toBe(16);
  expect(box.h).toBe(16);
  expect(Math.abs(box.countEnd - box.linkEnd)).toBeLessThan(1);
  await expect(page.getByRole("link", { name: "Stuck 4 stuck" })).toBeVisible();
});

/** D138 — the guide line and the bar on it, measured. The group's button pads
 * 12px and its icon is 16px, so the icon centres on 20px of the group's `<li>`.
 * The line is 1px, centred there and rounded down to a whole pixel: 19px. The
 * entries' links start at 24px, and the bar lands on the line. */
type Measure = {
  lineStart: number;
  lineWidth: number;
  lineTop: number;
  lineBottom: number;
  lineColor: string;
  barStart: number;
  barWidth: number;
  barColor: string;
};

async function measureGuide(page: Page, group: string, current: string): Promise<Measure> {
  const li = page.getByRole("button", { name: group }).locator("xpath=ancestor::li[1]");
  return li.evaluate((el, current) => {
    const rtl = getComputedStyle(el).direction === "rtl";
    const ul = el.querySelector("ul")!;
    const line = getComputedStyle(ul, "::before");
    const a = [...el.querySelectorAll("a")].find((x) => x.textContent?.trim() === current)!;
    const bar = getComputedStyle(a, "::before");
    const liBox = el.getBoundingClientRect();
    const ulBox = ul.getBoundingClientRect();
    const aBox = a.getBoundingClientRect();
    // Each start is measured from the <li>'s inline-start edge: its left in
    // LTR, its right in RTL.
    const lineStart = rtl ? liBox.right - ulBox.right + parseFloat(line.right) : ulBox.left - liBox.left + parseFloat(line.left);
    const barStart = rtl ? liBox.right - aBox.right + parseFloat(bar.right) : aBox.left - liBox.left + parseFloat(bar.left);
    return {
      lineStart,
      lineWidth: parseFloat(rtl ? line.borderRightWidth : line.borderLeftWidth),
      lineTop: parseFloat(line.top),
      lineBottom: parseFloat(line.bottom),
      lineColor: rtl ? line.borderRightColor : line.borderLeftColor,
      barStart,
      barWidth: parseFloat(bar.width),
      barColor: bar.backgroundColor,
    };
  }, current);
}

test("a guide line runs under the group's icon, and the current bar is a segment of it @interaction", async ({ page }) => {
  await page.goto(story("components-navtree--guide-line"), { waitUntil: "networkidle" });
  const m = await measureGuide(page, "Cards", "Suspended");
  expect(m.lineWidth).toBe(1);
  expect(m.lineStart).toBe(19);
  expect(m.lineTop).toBe(2);
  expect(m.lineBottom).toBe(2);
  expect(m.barWidth).toBe(1);
  expect(m.barStart).toBe(m.lineStart);
  expect(m.barColor).not.toBe(m.lineColor);
});

test("the guide line and the bar mirror in RTL @interaction", async ({ page }) => {
  await page.goto(story("components-navtree--guide-line"), { waitUntil: "networkidle" });
  await page.locator("[data-psi-theme='dark']").evaluate((el) => el.setAttribute("dir", "rtl"));
  const m = await measureGuide(page, "Cards", "Suspended");
  expect(m.lineWidth).toBe(1);
  expect(m.lineStart).toBe(19);
  expect(m.barStart).toBe(19);
});

test("icons take their own colours, and the current entry's icon follows its text @interaction", async ({ page }) => {
  await page.goto(story("components-navtree--guide-line"), { waitUntil: "networkidle" });
  const group = await page.getByRole("button", { name: "Cards" }).evaluate((b) => ({
    icon: getComputedStyle(b.querySelector("span[aria-hidden]")!).color,
    label: getComputedStyle(b).color,
  }));
  expect(group.icon).not.toBe(group.label);
  const entry = (name: string) =>
    page.getByRole("link", { name }).evaluate((a) => ({
      icon: getComputedStyle(a.querySelector("span[aria-hidden]")!).color,
      text: getComputedStyle(a).color,
    }));
  const search = await entry("Search");
  expect(search.icon).not.toBe(search.text);
  // Mark a top-level entry current: its text turns accent, and its icon with it.
  await page.getByRole("link", { name: "Account" }).evaluate((a) => a.setAttribute("aria-current", "page"));
  const account = await entry("Account");
  expect(account.icon).toBe(account.text);
  expect(account.text).not.toBe(search.text);
});

test("with the default tokens nothing moves: no line, a 3px bar at the link's edge, icons in their text's colour @interaction", async ({ page }) => {
  await page.goto(story("components-navtree--with-icons"), { waitUntil: "networkidle" });
  const m = await measureGuide(page, "Cards", "Active");
  expect(m.lineWidth).toBe(0);
  expect(m.barWidth).toBe(3);
  expect(m.barStart).toBe(24);
  const icons = await page.getByRole("navigation", { name: "Main" }).evaluate((nav) =>
    [...nav.querySelectorAll("span[aria-hidden]")]
      .filter((s) => s.querySelector("svg") && !s.closest("[class*='countSlot']"))
      .map((s) => getComputedStyle(s).color === getComputedStyle(s.parentElement!).color),
  );
  expect(icons.length).toBeGreaterThan(0);
  expect(icons.every(Boolean)).toBe(true);
});

/** D189 — the menu's own tokens. The two stories hold the same markup kinds:
 * with-icons at the defaults, menu-tokens with every new token set. */
const linkLook = (page: Page, name: string) =>
  page.getByRole("link", { name, exact: true }).evaluate((a) => {
    const cs = getComputedStyle(a);
    const icon = a.querySelector("span[aria-hidden]");
    return {
      color: cs.color,
      background: cs.backgroundColor,
      padding: cs.paddingInlineStart,
      icon: icon && getComputedStyle(icon).color,
    };
  });
const CLEAR = "rgba(0, 0, 0, 0)";

const rowGaps = (page: Page) =>
  page.getByRole("navigation", { name: "Main" }).evaluate((nav) => {
    const gaps = (ul: Element) => {
      const rows = [...ul.children].map((li) => li.getBoundingClientRect());
      return rows.slice(1).map((r, i) => Math.round((r.top - rows[i].bottom) * 100) / 100);
    };
    return { top: gaps(nav.querySelector("ul")!), nested: gaps(nav.querySelector("ul ul:not([hidden])")!) };
  });

test("the new menu tokens change nothing until they are set @interaction", async ({ page }) => {
  await page.goto(story("components-navtree--with-icons"), { waitUntil: "networkidle" });
  const current = await linkLook(page, "Active");
  const parent = await linkLook(page, "Archived");
  expect(parent.color).toBe(current.color);
  expect(current.padding).toBe("12px");
  await page.getByRole("link", { name: "Active" }).hover();
  expect((await linkLook(page, "Active")).background).toBe(current.background);
  expect(current.background).not.toBe(CLEAR);
  const gaps = await rowGaps(page);
  expect([...new Set([...gaps.top, ...gaps.nested])]).toEqual([2]);
  const chevron = await page.getByRole("button", { name: "Cards" }).evaluate((b) => ({
    chevron: getComputedStyle(b.querySelector(":scope > svg")!).color,
    label: getComputedStyle(b).color,
  }));
  expect(chevron.chevron).toBe(chevron.label);
});

test("set, they tell the parent from the page, show a hover on it, and keep its icon quiet @interaction", async ({ page }) => {
  await page.goto(story("components-navtree--menu-tokens"), { waitUntil: "networkidle" });
  const current = await linkLook(page, "Suspended");
  const parent = await linkLook(page, "Customers");
  expect(parent.color).not.toBe(current.color);
  expect(parent.icon).not.toBe(parent.color);
  expect(parent.icon).toBe((await linkLook(page, "Help")).icon);

  expect(current.background).toBe(CLEAR);
  await page.getByRole("link", { name: "Suspended" }).hover();
  const hovered = (await linkLook(page, "Suspended")).background;
  expect(hovered).not.toBe(CLEAR);
  await page.getByRole("link", { name: "Active", exact: true }).hover();
  expect((await linkLook(page, "Active")).background).toBe(hovered);

  const gaps = await rowGaps(page);
  expect([...new Set(gaps.top)]).toEqual([4]);
  expect([...new Set(gaps.nested)]).toEqual([2]);
  const chevron = await page.getByRole("button", { name: "Cards" }).evaluate((b) => ({
    chevron: getComputedStyle(b.querySelector(":scope > svg")!).color,
    label: getComputedStyle(b).color,
  }));
  expect(chevron.chevron).not.toBe(chevron.label);
});

/** D219 — the parent's colour and the current entry's hover surface follow the
 * older tokens where an app sets those: on the tree, not only at the theme. */
const OWN = { text: "rgb(124, 45, 146)", surface: "rgb(243, 232, 247)" };
const ownLook = (selector: string, more = "") =>
  `${selector} { --psi-nav-tree-item-fg-current: ${OWN.text}; --psi-nav-tree-item-bg-current: ${OWN.surface}; ${more} }`;
const looks = async (page: Page) => {
  await page.getByRole("link", { name: "Active", exact: true }).hover();
  return { parent: (await linkLook(page, "Archived")).color, hovered: (await linkLook(page, "Active")).background };
};

test("an app's colours on the tree reach the parent and the current entry's hover @interaction", async ({ page }) => {
  await page.goto(story("components-navtree--with-icons"), { waitUntil: "networkidle" });
  await page.addStyleTag({ content: ownLook("nav") });
  expect(await looks(page)).toEqual({ parent: OWN.text, hovered: OWN.surface });
});

test("a value of its own still wins, from an app and from a theme @interaction", async ({ page }) => {
  await page.goto(story("components-navtree--with-icons"), { waitUntil: "networkidle" });
  const own = "--psi-nav-tree-item-fg-parent: rgb(1, 2, 3); --psi-nav-tree-item-bg-current-hover: rgb(4, 5, 6);";
  const set = { parent: "rgb(1, 2, 3)", hovered: "rgb(4, 5, 6)" };
  // As a theme file writes it, on <html>, with the app's older pair on the tree.
  const theme = await page.addStyleTag({ content: `@layer psi.components { :root { ${own} } } ${ownLook("nav")}` });
  expect(await looks(page)).toEqual(set);
  await theme.evaluate((el) => (el as Element).remove());
  await page.addStyleTag({ content: ownLook("nav", own) });
  expect(await looks(page)).toEqual(set);
});

test("a theme inside another does not take the outer one's parent colour @interaction", async ({ page }) => {
  await page.goto(story("components-navtree--with-icons"), { waitUntil: "networkidle" });
  await page.addStyleTag({ content: "@layer psi.components { :root { --psi-nav-tree-item-fg-parent: rgb(1, 2, 3); --psi-nav-tree-item-bg-current-hover: rgb(4, 5, 6); } }" });
  await page.getByRole("navigation", { name: "Main" }).evaluate((nav) => nav.parentElement!.setAttribute("data-psi-theme", "dark"));
  const current = await linkLook(page, "Active");
  expect(await looks(page)).toEqual({ parent: current.color, hovered: current.background });
});

test("the guide line, its bar and both labels follow the entry's padding, in both directions @interaction", async ({ page }) => {
  await page.goto(story("components-navtree--menu-tokens"), { waitUntil: "networkidle" });
  const starts = () =>
    page.getByRole("navigation", { name: "Main" }).evaluate((nav) => {
      const rtl = getComputedStyle(nav).direction === "rtl";
      const box = nav.getBoundingClientRect();
      const start = (el: Element) => {
        const r = el.getBoundingClientRect();
        return rtl ? box.right - r.right : r.left - box.left;
      };
      const icons = [...nav.querySelectorAll(":scope > ul > li > a > span[aria-hidden], :scope > ul > li > button > span[aria-hidden]")];
      return [...new Set(icons.map(start))];
    });
  for (const dir of ["ltr", "rtl"]) {
    await page.locator("html").evaluate((el, d) => el.setAttribute("dir", d), dir);
    // 8px of padding, a 16px icon: its centre is at 16, so the 1px line is at 15.
    const m = await measureGuide(page, "Cards", "Suspended");
    expect(m.lineStart, dir).toBe(15);
    expect(m.barStart, dir).toBe(15);
    expect(await starts(), dir).toEqual([8]);
  }
});

test("a sidebar-aligned brand keeps its icon on the menu's column when the padding moves @interaction", async ({ page }) => {
  await page.goto(story("components-navtree--menu-tokens"), { waitUntil: "networkidle" });
  const inset = (padding: string) =>
    page.locator("html").evaluate((html, p) => {
      // At :root, as a theme sets it.
      if (p) html.style.setProperty("--psi-nav-tree-item-padding-inline", p);
      const probe = document.createElement("div");
      probe.style.cssText = "position:absolute;inline-size:calc(var(--psi-navbar-brand-inset) + 100px)";
      document.body.append(probe);
      const w = probe.getBoundingClientRect().width - 100;
      probe.remove();
      return w;
    }, padding);
  expect(await inset("")).toBe(12);
  expect(await inset("8px")).toBe(8);
});

/** D189 — nested corners: outer radius = inner radius + the distance between
 * the two edges, measured on what the browser lays out. */
test("each nested surface's outer radius is its inner radius plus the distance between the edges @interaction", async ({ page }) => {
  await page.goto(story("components-panel--nested-corners"), { waitUntil: "networkidle" });
  const pairs = await page.locator("[class*='panel']").evaluateAll((panels) =>
    panels.map((p) => {
      const card = p.firstElementChild!;
      const o = p.getBoundingClientRect();
      const i = card.getBoundingClientRect();
      return {
        outer: parseFloat(getComputedStyle(p).borderTopLeftRadius),
        inner: parseFloat(getComputedStyle(card).borderTopLeftRadius),
        between: [i.left - o.left, i.top - o.top],
      };
    }),
  );
  expect(pairs).toEqual([
    { outer: 16, inner: 8, between: [8, 8] },
    { outer: 12, inner: 4, between: [8, 8] },
  ]);
});
