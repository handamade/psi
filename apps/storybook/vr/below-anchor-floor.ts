import type { Page } from "@playwright/test";

/** Makes the page behave as a browser without CSS anchor positioning does
 * (D186). Call it before `goto`. Returns how many `@supports` blocks it has
 * switched off so far: assert it is more than 0 once the popup is open, or a
 * change to how the CSS is written or served would leave the test on the CSS
 * path without a word.
 *
 * Both halves are needed. Faking `CSS.supports` reaches the placement hook
 * only: the browser still applies the stylesheets' `@supports (anchor-name)`
 * blocks, whose `position-area` would offset the script's inset a second time.
 * So the served CSS is rewritten to a condition that is false, which switches
 * off whatever those blocks hold, for every component, with no list of
 * properties here to keep in step. */
export async function belowAnchorFloor(page: Page) {
  await page.addInitScript(() => {
    const original = CSS.supports.bind(CSS);
    CSS.supports = ((...args: [string, string?]) =>
      /anchor/.test(args.join(" ")) ? false : original(...(args as [string, string]))) as typeof CSS.supports;
  });
  let rewritten = 0;
  await page.route(/\.css(\?|$)/, async (route) => {
    const response = await route.fetch();
    const css = await response.text();
    const body = css.replace(/@supports\s*\(\s*anchor-name\s*:/g, () => {
      rewritten += 1;
      return "@supports (psi-no-anchor-name:";
    });
    await route.fulfill({ response, body });
  });
  return () => rewritten;
}
