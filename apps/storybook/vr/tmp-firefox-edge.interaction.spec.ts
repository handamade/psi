import { spawn } from "node:child_process";
import { firefox, test } from "@playwright/test";
import type { Page } from "@playwright/test";
import { notIn } from "./engines.ts";

/** TEMPORARY: what Firefox does when Tab leaves a grid that is last on the page. Not for main. */
const now = (page: Page) =>
  page.evaluate(() => {
    const w = window as unknown as { log: string[] };
    const a = document.activeElement!;
    const said = w.log.splice(0);
    const edges = [...document.querySelectorAll("[data-psi-table-grid-edge]")];
    const at = edges.includes(a) ? `edge ${edges.indexOf(a)}` : `${a.tagName} ${a.getAttribute("aria-label") ?? a.textContent!.slice(0, 12)}`;
    return `active=${at} hasFocus=${document.hasFocus()} events=[${said.join(", ")}]`;
  });

async function walk(page: Page, where: string, url: string, keys: string[]) {
  await page.goto(url, { waitUntil: "networkidle" });
  await page.evaluate(() => {
    const w = window as unknown as { log: string[] };
    w.log = [];
    for (const type of ["focus", "blur"]) window.addEventListener(type, (e) => w.log.push(`${type}:${e.target === window ? "WINDOW" : e.target === document ? "DOCUMENT" : (e.target as Element).tagName}`), true);
  });
  for (const key of keys) {
    await page.keyboard.press(key);
    await page.waitForTimeout(150);
    console.log(`EDGE ${where} ${key}: ${await now(page)}`);
  }
}

test("what Firefox does after the last stop @interaction", async ({ page, baseURL }) => {
  notIn(["chromium", "webkit"], "about Firefox");
  test.setTimeout(120_000);
  const url = (id: string) => `${baseURL}/iframe.html?id=${id}&globals=theme:light`;
  const keys = ["Tab", "Tab", "Tab", "Tab", "Shift+Tab", "Shift+Tab"];
  await walk(page, "no-window grid-last", url("data-table-grid--pinned"), keys);
  await walk(page, "no-window field-after-grid", url("data-table-grid--keys"), keys);
  await walk(page, "no-window plain-buttons", url("components-toolbar--align-end"), keys);
  const x = spawn("Xvfb", [":97", "-screen", "0", "1280x900x24"], { stdio: "ignore" });
  x.on("error", (e) => console.log(`EDGE no Xvfb: ${e.message}`));
  await new Promise((r) => setTimeout(r, 1500));
  try {
    const browser = await firefox.launch({ headless: false, env: { ...process.env, DISPLAY: ":97" } as Record<string, string> });
    const real = await browser.newPage();
    await walk(real, "WINDOW grid-last", url("data-table-grid--pinned"), [...keys, "Tab", "Tab", "Tab"]);
    await walk(real, "WINDOW field-after-grid", url("data-table-grid--keys"), keys);
    await walk(real, "WINDOW plain-buttons", url("components-toolbar--align-end"), keys);
    await browser.close();
  } catch (e) {
    console.log(`EDGE window failed: ${(e as Error).message.slice(0, 400)}`);
  }
  x.kill();
  throw new Error("the probe is done: red on purpose");
});
