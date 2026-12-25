import { test } from "@playwright/test";
import type { Page } from "@playwright/test";

/** D218: the behaviour specs run in Chromium, Firefox and WebKit. A spec that
 * does not run in one of them, or is known to fail there, says why as its first
 * line, and the run prints it (browser-report.ts). */

export type Engine = "chromium" | "firefox" | "webkit";

/** `vr`'s config has no projects, and is Chromium. */
export const engine = (): Engine => test.info().project.use.browserName ?? "chromium";

/** Playwright can do these in Chromium only. */
export const TOOL = {
  tree: "reads the browser's own accessibility tree, which Playwright reaches in Chromium only",
  pdf: "prints to PDF, which Playwright does in Chromium only",
  keypad: "presses a keypad key with Num Lock on, which Playwright can do in Chromium only",
  drop: "drops a file as the system does, which Playwright can do in Chromium only",
} as const;

/** `forced-colors` is for Windows contrast themes: Safari has no such mode, and
 * WebKit draws the page as ever when Playwright asks for it. */
export const NO_FORCED_COLOURS = "forced colours are a Windows contrast theme, which Safari does not have";

/** What a native control that is off, or a native Select, looks like is the
 * browser's: Firefox draws the ground at half strength and leaves the border in
 * ButtonBorder. It also smooths small text on Linux to other greys. */
export const FORCED_BY_FIREFOX =
  "compares with a native control's forced colours, or finds GrayText in the pixels of small text, and Firefox draws both its own way";

/** A key from Playwright reaches Firefox's page and its default action in one go,
 * and what React draws for the `keydown` comes after both. A key a person presses
 * waits for it: checked with keys from the system (D218). */
export const KEYS_IN_FIREFOX =
  "needs what React draws for a `keydown` before the key acts, which in Firefox a pressed key gives and Playwright's does not";

/** Skips the spec outside Chromium. For a tool Playwright lacks elsewhere, or a
 * thing the other browsers do not have, never for a fault. */
export const chromiumOnly = (reason: string) => test.skip(engine() !== "chromium", reason);

/** Skips the spec in the named browsers, for the same two reasons. */
export const notIn = (engines: Engine[], reason: string) => test.skip(engines.includes(engine()), reason);

/** A fault that is written down and not fixed yet: the spec runs, and must fail.
 * Once it passes the run fails, so the mark cannot outlive the fault. */
export const knownFault = (engines: Engine[], reason: string) => test.fail(engines.includes(engine()), reason);

/** Marks a sweep: specs that look at every story, about 560 to a file. With them
 * one browser takes longer than all of a pull request's checks, so there CI runs
 * Firefox and WebKit without them (`PSI_SWEEPS=skip`), and on `main` the sweeps
 * alone. A tag and not a skip, or the parts of a run would be uneven. */
export const SWEEP = { tag: "@sweep" };

/** Puts `text` on the clipboard by hand: only Chromium lets a page be given the
 * permission to write to it. Focus goes back to where it was. */
export async function copy(page: Page, text: string): Promise<void> {
  const held = await page.evaluateHandle((value) => {
    const before = document.activeElement;
    const area = document.createElement("textarea");
    area.id = "copy-from";
    area.value = value;
    document.body.append(area);
    area.select();
    return before;
  }, text);
  await page.keyboard.press("ControlOrMeta+c");
  await held.evaluate((before) => {
    document.getElementById("copy-from")!.remove();
    if (before instanceof HTMLElement) before.focus();
  });
}
