import { test, expect } from "@playwright/test";

/** D173 — `.psi-struck` on a container reaches the labels in it, and not the
 * buttons. In a browser, because jsdom computes no cascade-layer rule. No
 * screenshots, so it passes on macOS as well as CI. */

test("the line reaches a StatusTag, a Tag and a Count in a struck value @interaction", async ({ page }) => {
  await page.goto("/iframe.html?id=components-statustag--struck&globals=theme:light", { waitUntil: "networkidle" });
  const lines = await page.locator("dd[class*=psi-struck]").evaluate((dd) => {
    const line = (el: Element) => getComputedStyle(el).textDecorationLine;
    const label = (el: Element) => el.lastElementChild!;
    return {
      status: line(label(dd.querySelector("[data-psi-status-tag]")!)),
      tag: line(label(dd.querySelector("[data-psi-tag]")!)),
      count: line(dd.querySelector("[class*=count]")!),
      value: line(dd),
    };
  });
  expect(lines).toEqual({ status: "line-through", tag: "line-through", count: "line-through", value: "line-through" });
  const current = page.locator("dl > div:not([data-struck]) [data-psi-status-tag] > :last-child");
  expect(await current.evaluate((el) => getComputedStyle(el).textDecorationLine)).toBe("none");
});

test("a button in a struck container keeps its label unstruck @interaction", async ({ page }) => {
  await page.goto("/iframe.html?id=components-tag--filter-group&globals=theme:light", { waitUntil: "networkidle" });
  const lines = await page.locator("#storybook-root").evaluate((root) => {
    root.classList.add("psi-struck");
    const line = (el: Element) => getComputedStyle(el).textDecorationLine;
    const button = root.querySelector("button")!;
    // A Tag in a button is part of the action, so its label stays too.
    button.append(root.querySelector("[data-psi-tag]")!.cloneNode(true));
    return { tag: line(root.querySelector(":not(button) > [data-psi-tag] > span")!), button: [button, ...button.querySelectorAll("*")].map(line) };
  });
  expect(lines.tag).toBe("line-through");
  expect(new Set(lines.button)).toEqual(new Set(["none"]));
});

test("the line reaches the text and the tags of a struck table cell, not its button (D212) @interaction", async ({ page }) => {
  await page.goto("/iframe.html?id=data-table--struck&globals=theme:light", { waitUntil: "networkidle" });
  const cells = await page.locator("#storybook-root tbody tr:nth-child(2)").evaluate((row) => {
    const line = (el: Element) => getComputedStyle(el).textDecorationLine;
    const [name, command, state, bytes, change] = [...row.children];
    return {
      name: line(name!),
      text: [command, bytes, change].map((cell) => line(cell!)),
      // Tags with nothing but spaces between them: no line through the spaces (D227).
      spaces: line(state!),
      status: line(state!.querySelector("[data-psi-status-tag]")!.lastElementChild!),
      tag: line(state!.querySelector("[data-psi-tag]")!.lastElementChild!),
      count: line(state!.querySelector("[class*=count]")!),
      // An inline-flex box: the line of the cell does not enter it.
      button: [getComputedStyle(command!.querySelector("button")!).display, line(command!.querySelector("button")!)],
    };
  });
  expect(cells).toEqual({
    name: "none",
    text: Array(3).fill("line-through"),
    spaces: "none",
    status: "line-through",
    tag: "line-through",
    count: "line-through",
    button: ["inline-flex", "none"],
  });
  await expect(page.getByRole("cell", { name: "No longer current: 980" })).toHaveCount(1);
  await expect(page.getByRole("rowheader", { name: "Withdrawn: 3" })).toHaveCount(1);
});

/** `sticky` is a table in a scrolling element of the app's own. A TableContainer
 * would hold the word without the cell's help. */
test("the hidden word of a struck cell below the fold does not stretch the page (D212) @interaction", async ({ page }) => {
  await page.goto("/iframe.html?id=data-table--sticky&globals=theme:light", { waitUntil: "networkidle" });
  const [before, after] = await page.evaluate(() => {
    const height = () => document.documentElement.scrollHeight;
    const from = height();
    // As the component draws it: its class comes from a struck cell's own rule.
    const cls = [...document.styleSheets].flatMap((s) => [...s.cssRules]).flatMap(function flat(r): CSSRule[] {
      return "cssRules" in r && !(r instanceof CSSStyleRule) ? [...(r as CSSGroupingRule).cssRules].flatMap(flat) : [r];
    }).map((r) => /\.(_struck_\w+)/.exec((r as CSSStyleRule).selectorText ?? "")?.[1]).find(Boolean);
    if (!cls) throw new Error("no rule for a struck cell");
    for (const cell of document.querySelectorAll("tbody td")) {
      cell.classList.add(cls, "psi-struck");
      cell.insertAdjacentHTML("afterbegin", '<span class="psi-sr-only">No longer current:</span>');
    }
    return [from, height()];
  });
  expect(after).toBe(before);
});
