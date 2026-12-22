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
