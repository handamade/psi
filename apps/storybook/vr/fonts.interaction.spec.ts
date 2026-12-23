import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";

/** D195 — which font each part is drawn in, read back in Chromium: jsdom neither
 * layers a stylesheet nor resolves a var(). No screenshots. */

const story = (id: string, theme = "light") =>
  `/iframe.html?id=tokens-and-assets-typography--${id}&viewMode=story&globals=theme:${theme}`;

/** Titles below the page title: in the heading font. */
const TITLES: Record<string, string> = {
  "Text h2": 'h2:has-text("Open this week")',
  "Text h3": 'h3:has-text("Waiting for the bank")',
  "Text h4": 'h4:has-text("Two accounts")',
  "Banner title": 'strong:has-text("Cut-off is at 16:00")',
  "InlineAlert title": 'strong:has-text("Two orders were refused")',
  "TableCaption": "caption >> nth=0",
  "TableHeaderCell": 'th[scope=col]:has-text("Account")',
  "numeric TableHeaderCell": 'th[scope=col]:has-text("Amount")',
  "chart title": 'figure span:has-text("Settled by day")',
};
/** Text, labels and data beside them: in the body's. */
const BODY: Record<string, string> = {
  "Text p": 'p:has-text("Twelve orders")',
  "Banner body": '[data-psi-message-body]:has-text("Orders after")',
  "InlineAlert body": '[data-psi-message-body]:has-text("The bank did")',
  "caption detail": "caption span",
  "row header": "th[scope=row] >> nth=0",
  "cell": "td >> nth=0",
  "Field label": "label >> nth=0",
  "Input": "input",
  "Textarea": "textarea",
  "DescriptionList term": "dt",
  "Button": 'button:has-text("Refuse all")',
};

/** Storybook keeps a hidden docs table of its own in the page, ahead of the story. */
const ROOT = "#storybook-root";
const inStory = (page: Page, selector: string) => page.locator(ROOT).locator(selector).first();

const face = (page: Page, selector: string) =>
  inStory(page, selector).evaluate((el) => {
    const cs = getComputedStyle(el);
    return { family: cs.fontFamily, rest: `${cs.fontWeight} ${cs.fontSize}/${cs.lineHeight} ${cs.fontVariantNumeric}` };
  });

/** Sets font roles on an element, as an app's inline style would. */
const setRoles = (page: Page, selector: string, roles: Record<string, string>) =>
  page.locator(selector).first().evaluate((el, r) => {
    for (const [role, stack] of Object.entries(r)) (el as HTMLElement).style.setProperty(`--psi-font-${role}`, stack);
  }, roles);

const ROLES = { sans: "role-sans", display: "role-display", heading: "role-heading", mono: "role-mono" };

test("with no font set, every title is in the body's font @interaction", async ({ page }) => {
  await page.goto(story("titles-by-default"), { waitUntil: "networkidle" });
  const body = (await face(page, BODY["Text p"])).family;
  expect(body).toContain("system-ui");
  for (const [name, selector] of Object.entries({ ...TITLES, ...BODY, "page title": "h1" })) {
    expect((await face(page, selector)).family, name).toBe(body);
  }
});

test("the heading font reaches every title below the page's, and nothing else; size and weight stay @interaction", async ({ page }) => {
  await page.goto(story("titles-by-default"), { waitUntil: "networkidle" });
  const all = { ...TITLES, ...BODY, "page title": "h1" };
  const before: Record<string, string> = {};
  for (const [name, selector] of Object.entries(all)) before[name] = (await face(page, selector)).rest;
  await setRoles(page, "html", ROLES);
  for (const [name, selector] of Object.entries(all)) {
    const now = await face(page, selector);
    expect(now.family, name).toBe(name in TITLES ? "role-heading" : name === "page title" ? "role-display" : "role-sans");
    expect(now.rest, name).toBe(before[name]);
  }
});

test("a dialog's title takes the heading font, and its text does not @interaction", async ({ page }) => {
  await page.goto(story("titles-by-default"), { waitUntil: "networkidle" });
  await setRoles(page, "html", ROLES);
  await page.getByRole("button", { name: "Refuse all" }).click();
  expect(await face(page, "dialog h2")).toEqual({ family: "role-heading", rest: "500 18px/28px normal" });
  expect((await face(page, "dialog p")).family).toBe("role-sans");
});

test("column headers take it at every table size and in compact, row headers never do @interaction", async ({ page }) => {
  await page.goto(story("titles-by-default"), { waitUntil: "networkidle" });
  await setRoles(page, "html", ROLES);
  const table = inStory(page, "table");
  const check = async (when: string, size: string) => {
    expect(await face(page, TITLES.TableHeaderCell), when).toMatchObject({ family: "role-heading", rest: expect.stringContaining(`500 ${size}`) });
    expect(await face(page, BODY["row header"]), when).toMatchObject({ family: "role-sans", rest: expect.stringContaining(`500 ${size}`) });
  };
  for (const [size, px] of [["24", "12px"], ["32", "14px"], ["40", "14px"], ["48", "14px"]]) {
    await table.evaluate((el, s) => el.setAttribute("data-size", s), size);
    await check(`size ${size}`, px);
  }
  await table.evaluate((el) => el.setAttribute("data-size", "default"));
  await page.locator("html").evaluate((el) => el.setAttribute("data-psi-density", "compact"));
  await check("compact", "12px");
});

test("fonts are the page theme's: inside a nested theme nothing changes, Textarea included @interaction", async ({ page }) => {
  await page.goto(story("heading-font"), { waitUntil: "networkidle" });
  const faces = () => page.locator("#storybook-root > div").evaluate((root) =>
    [...root.querySelectorAll("*")].map((el) => `${el.closest("button") ? "in a button" : el.tagName} ${getComputedStyle(el).fontFamily}`));
  const before = await faces();
  expect(before.filter((f) => f.startsWith("TEXTAREA"))).toHaveLength(1);
  expect(before.some((f) => f.includes("Georgia"))).toBe(true);
  // A shipped theme with fonts of its own, then every role by hand.
  const root = page.locator("#storybook-root > div");
  await root.evaluate((el) => el.setAttribute("data-psi-theme", "ember"));
  expect(await root.evaluate((el) => getComputedStyle(el).getPropertyValue("--psi-font-sans"))).toContain("Archivo");
  // Ember sets Button's font token to its mono style, which is a style and not
  // a role: the button changes, to the page's mono font.
  const nested = await faces();
  const outsideButtons = (list: string[]) => list.filter((f) => !f.startsWith("in a button"));
  expect(outsideButtons(nested)).toEqual(outsideButtons(before));
  expect(nested.join()).not.toMatch(/Archivo|IBM Plex/);
  await root.evaluate((el) => el.removeAttribute("data-psi-theme"));
  await setRoles(page, "#storybook-root > div", ROLES);
  expect(await faces()).toEqual(before);
});

test("an app's fonts on :root beat the page theme's when unlayered or in a later layer @interaction", async ({ page }) => {
  await page.goto(story("titles-by-default", "ember"), { waitUntil: "networkidle" });
  const h2 = async () => (await face(page, TITLES["Text h2"])).family;
  expect(await h2()).toContain("Archivo");
  const withCss = async (css: string) => {
    const style = await page.addStyleTag({ content: css });
    const family = await h2();
    await style.evaluate((el) => (el as unknown as Element).remove());
    return family;
  };
  expect(await withCss(":root { --psi-font-heading: mine; }")).toBe("mine");
  expect(await withCss("@layer app { :root { --psi-font-heading: mine; } }")).toBe("mine");
  // The theme sets sans, display, serif and mono. In an earlier layer they win.
  expect(await withCss("@layer psi.base { :root { --psi-font-sans: mine; } }")).toContain("Archivo");
  expect(await withCss(":root { --psi-font-sans: mine; }")).toBe("mine");
});

test("the parts of a text style make up its shorthand @interaction", async ({ page }) => {
  await page.goto(story("titles-by-default"), { waitUntil: "networkidle" });
  const styles = await page.evaluate(() => {
    const root = getComputedStyle(document.documentElement);
    const names = ["12-16-regular", "14-20-medium", "20-28-semibold", "heading-18-28-medium", "mono-13-20-regular"];
    const read = (css: string) => {
      const el = document.createElement("p");
      el.style.cssText = css;
      document.body.append(el);
      const cs = getComputedStyle(el);
      const out = `${cs.fontWeight} ${cs.fontSize}/${cs.lineHeight}`;
      el.remove();
      return out;
    };
    return names.map((n) => ({
      n,
      set: root.getPropertyValue(`--psi-text-${n}-size`) !== "",
      whole: read(`font: var(--psi-text-${n})`),
      parts: read(`font-size: var(--psi-text-${n}-size); line-height: var(--psi-text-${n}-line); font-weight: var(--psi-text-${n}-weight)`),
    }));
  });
  for (const s of styles) {
    expect(s.set, s.n).toBe(true);
    expect(s.parts, s.n).toBe(s.whole);
  }
});
