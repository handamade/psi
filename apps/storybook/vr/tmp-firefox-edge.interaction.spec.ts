import { spawn } from "node:child_process";
import { test } from "@playwright/test";
import { notIn } from "./engines.ts";

/** TEMPORARY, not for main: an ordinary Firefox, whose keys go through the browser's
 * window as a person's do. Playwright hands them to the page, so there Tab can never
 * reach the toolbar. */
const DRIVER = "http://127.0.0.1:4477";
const PRESS = `
  const win = Services.wm.getMostRecentWindow("navigator:browser");
  const tip = Cc["@mozilla.org/text-input-processor;1"].createInstance(Ci.nsITextInputProcessor);
  tip.beginInputTransactionForTests(win);
  const shift = new win.KeyboardEvent("", { key: "Shift", code: "ShiftLeft", keyCode: 16 });
  const tab = new win.KeyboardEvent("", { key: "Tab", code: "Tab", keyCode: 9 });
  if (arguments[0]) tip.keydown(shift);
  tip.keydown(tab);
  tip.keyup(tab);
  if (arguments[0]) tip.keyup(shift);`;
const WHERE = `
  const a = Services.wm.getMostRecentWindow("navigator:browser").document.activeElement;
  return a ? a.localName + "#" + a.id : "none";`;
const PAGE = `
  const a = document.activeElement;
  const edges = [...document.querySelectorAll("[data-psi-table-grid-edge]")];
  const said = (window.log ?? []).splice(0);
  const at = edges.includes(a) ? "EDGE " + edges.indexOf(a) : a.tagName + " " + (a.getAttribute("aria-label") ?? a.textContent.slice(0, 12));
  return at + " hasFocus=" + document.hasFocus() + " events=[" + said.join(", ") + "]";`;
const LISTEN = `
  window.log = [];
  for (const type of ["focus", "blur"]) window.addEventListener(type, (e) => window.log.push(type + ":" + (e.target === window ? "WINDOW" : e.target === document ? "DOCUMENT" : e.target.tagName)), true);
  if (arguments[0]) { const b = document.createElement("button"); b.textContent = "plain last"; document.body.append(b); }`;

test("what an ordinary Firefox does after the last stop @interaction", async ({ baseURL }) => {
  notIn(["chromium", "webkit"], "about Firefox");
  test.setTimeout(150_000);
  const driver = spawn("geckodriver", ["--port", "4477", "--allow-system-access"], { stdio: "ignore" });
  driver.on("error", (e) => console.log(`\nPROBE no driver: ${e.message}`));
  await new Promise((r) => setTimeout(r, 2000));
  const call = async (method: string, path: string, body?: object) => {
    const res = await fetch(DRIVER + path, { method, body: body && JSON.stringify(body), headers: { "content-type": "application/json" } });
    const { value } = (await res.json()) as { value: Record<string, unknown> & string };
    if (!res.ok) throw new Error(`${path}: ${JSON.stringify(value).slice(0, 300)}`);
    return value;
  };
  let session = "";
  try {
    const made = await call("POST", "/session", { capabilities: { alwaysMatch: { "moz:firefoxOptions": { args: ["-headless"] } } } });
    session = `/session/${made.sessionId as unknown as string}`;
    const run = async (context: "chrome" | "content", script: string, ...args: unknown[]) => {
      await call("POST", `${session}/moz/context`, { context });
      return call("POST", `${session}/execute/sync`, { script, args });
    };
    for (const control of [false, true]) {
      await run("content", "return 1");
      await call("POST", `${session}/url`, { url: `${baseURL}/iframe.html?id=data-table-grid--pinned&globals=theme:light` });
      await new Promise((r) => setTimeout(r, 2500));
      await run("content", LISTEN, control);
      await run("chrome", `Services.wm.getMostRecentWindow("navigator:browser").gBrowser.selectedBrowser.focus();`);
      const keys = control ? ["Tab", "Tab", "Tab", "Shift+Tab", "Shift+Tab"] : ["Tab", "Tab", "Shift+Tab", "Tab", "Shift+Tab", "Shift+Tab", "Tab"];
      for (const [i, key] of keys.entries()) {
        await run("chrome", PRESS, key.startsWith("Shift"));
        await new Promise((r) => setTimeout(r, 400));
        console.log(`\nPROBE ${control ? "plain button last" : "grid last"} ${i + 1} ${key}: browser=${await run("chrome", WHERE)} page=${await run("content", PAGE)}`);
      }
    }
  } catch (e) {
    console.log(`\nPROBE failed: ${(e as Error).message}`);
  } finally {
    if (session) await call("DELETE", session).catch(() => undefined);
    driver.kill();
  }
  throw new Error("the probe is done: red on purpose");
});
