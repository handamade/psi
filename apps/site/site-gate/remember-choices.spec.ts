import { readFileSync } from "node:fs";
import { test, expect } from "@playwright/test";
import type { BrowserContext, Page } from "@playwright/test";
import ts from "typescript";

import { BASE } from "./helpers";

/** D196: the guide "Remember theme and density" is code to copy, so the code in
 * it is what runs here: its head script and its module, on a page of their own. */

const guide = readFileSync(new URL("../../../packages/docs/guides/remember-choices.mdx", import.meta.url), "utf8");
const block = (lang: string, holds: string) => {
  const found = [...guide.matchAll(/```(\w+)\n([\s\S]*?)```/g)].filter((m) => m[1] === lang && m[2].includes(holds));
  if (found.length !== 1) throw new Error(`${found.length} ${lang} blocks in the guide hold "${holds}"`);
  return found[0][2];
};

const HEAD = block("html", "prefers-color-scheme");
/** The module as a page runs it. Its React hook has a unit test (packages/react), so React is left out here. */
const MODULE = ts.transpileModule(block("tsx", "// preferences.ts"), {
  compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext },
}).outputText.replace(/^import .*"react";$/m, "const useSyncExternalStore = () => {};");

const PAGE = `<!doctype html><html lang="en"><head><title>App</title>${HEAD}</head><body><p>App</p>
<script>
  const root = document.documentElement;
  const seen = () => root.dataset.psiTheme + " " + root.dataset.psiDensity;
  window.atBody = seen();
  window.changes = [];
  new MutationObserver(() => window.changes.push(seen())).observe(root, { attributes: true });
</script>
<script type="module">import * as preferences from "/app/preferences.js"; window.preferences = preferences; window.ready = true;</script>
</body></html>`;

async function serveApp(context: BrowserContext) {
  await context.route("**/app/", (route) => route.fulfill({ contentType: "text/html", body: PAGE }));
  await context.route("**/app/preferences.js", (route) => route.fulfill({ contentType: "text/javascript", body: MODULE }));
}
async function openApp(page: Page) {
  await page.goto(`${BASE}/app/`);
  await page.waitForFunction("window.ready === true");
}
const shown = (page: Page) => page.evaluate(() => `${document.documentElement.dataset.psiTheme} ${document.documentElement.dataset.psiDensity}`);
const choose = (page: Page, change: object) =>
  page.evaluate((c) => (window as never as { preferences: { setPreferences(c: object): void } }).preferences.setPreferences(c), change);

test.beforeEach(({ context }) => serveApp(context));

test("the guide's page starts from the system's theme and the default density", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await openApp(page);
  expect(await page.evaluate("window.atBody")).toBe("dark default");
  await page.emulateMedia({ colorScheme: "light" });
  await expect.poll(() => shown(page), "it follows the system while nothing is chosen").toBe("light default");
});

test("a stored choice is on the page before its body is read, and nothing changes after", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "light" });
  await openApp(page);
  await choose(page, { theme: "dark", density: "compact" });
  expect(await shown(page)).toBe("dark compact");
  await page.emulateMedia({ colorScheme: "dark" });
  await page.emulateMedia({ colorScheme: "light" });
  expect(await shown(page), "a chosen theme stays when the system's changes").toBe("dark compact");
  await openApp(page);
  expect(await page.evaluate("window.atBody")).toBe("dark compact");
  const changes = await page.evaluate<string[]>("window.changes");
  expect(changes.filter((c) => c !== "dark compact")).toEqual([]);
});

test("the app's other windows follow a change, and a choice made in each is kept", async ({ page, context }) => {
  await page.emulateMedia({ colorScheme: "light" });
  await openApp(page);
  const other = await context.newPage();
  await other.emulateMedia({ colorScheme: "light" });
  await openApp(other);
  await choose(page, { density: "compact" });
  await expect.poll(() => shown(other)).toBe("light compact");
  await choose(other, { theme: "dark" });
  await expect.poll(() => shown(page)).toBe("dark compact");
  // Back to the system's theme, in both.
  await choose(page, { theme: "system" });
  expect(await shown(page)).toBe("light compact");
  await expect.poll(() => shown(other)).toBe("light compact");
  await other.emulateMedia({ colorScheme: "dark" });
  await expect.poll(() => shown(other)).toBe("dark compact");
});

test("a page the back button brings back takes a change it did not hear", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "light" });
  await openApp(page);
  // Storage events reach other windows only, so a write in this one is unheard, as one is in a page put away.
  await page.evaluate(() => localStorage.setItem("psi-density", "compact"));
  expect(await shown(page)).toBe("light default");
  await page.evaluate(() => window.dispatchEvent(new PageTransitionEvent("pageshow", { persisted: true })));
  expect(await shown(page)).toBe("light compact");
});

test("another key in storage changes nothing", async ({ page, context }) => {
  await openApp(page);
  const other = await context.newPage();
  await openApp(other);
  await page.evaluate(() => { window.document.documentElement.dataset.psiDensity = "compact"; });
  // Listening starts before the first write: an event can arrive long after its write, so one sent earlier could still turn up.
  await page.evaluate(() => {
    const heard: string[] = [];
    Object.assign(window, { heard });
    window.addEventListener("storage", (e) => heard.push(`${e.key}=${e.newValue}`));
  });
  await other.evaluate(() => { localStorage.setItem("unrelated", "1"); });
  await other.evaluate(() => { localStorage.setItem("unrelated", "2"); });
  // The module's own listener was added first, so it has had each event by the time this one hears it.
  await expect.poll(() => page.evaluate("window.heard")).toEqual(["unrelated=1", "unrelated=2"]);
  expect(await shown(page)).toMatch(/ compact$/);
});

test("with storage blocked, a choice lasts as long as the page", async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(window, "localStorage", { get() { throw new DOMException("denied", "SecurityError"); } }));
  await page.emulateMedia({ colorScheme: "dark" });
  await openApp(page);
  expect(await shown(page)).toBe("dark default");
  await choose(page, { theme: "light", density: "compact" });
  expect(await shown(page)).toBe("light compact");
});

test("a stored value that is neither theme is ignored", async ({ page }) => {
  await page.addInitScript(() => { localStorage.setItem("psi-theme", "acme"); localStorage.setItem("psi-density", "tiny"); });
  await page.emulateMedia({ colorScheme: "dark" });
  await openApp(page);
  expect(await page.evaluate("window.atBody")).toBe("dark default");
  expect(await shown(page)).toBe("dark default");
});
