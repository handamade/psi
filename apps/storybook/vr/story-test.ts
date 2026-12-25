import type * as Playwright from "@playwright/test";
// By its path: here the package's own name is this file. No types lie beside it.
// @ts-expect-error TS7016
import * as untyped from "../../../node_modules/@playwright/test/index.mjs";
// @ts-expect-error TS7016
export * from "../../../node_modules/@playwright/test/index.mjs";

const { test: base } = untyped as typeof Playwright;

/** D218: in Firefox and WebKit the specs get this for `@playwright/test`
 * (tsconfig.browsers.json). Both call the network idle while a busy runner is
 * still starting Storybook, and a spec then read an empty page, or a dialog
 * halfway through its entrance. So here `page.goto` also waits until the story is
 * there, in its fonts, with its entrance over: what the idle half second gives in
 * Chromium, whose `vr` run does without this. An animation of a second or more is
 * no entrance: a server-drawn chart waits for React with one. */
export const test = base.extend({
  page: async ({ page }, use) => {
    const goto = page.goto.bind(page);
    page.goto = async (url, options) => {
      const response = await goto(url, options);
      if (url.includes("iframe.html")) {
        await page.waitForFunction(() => {
          const drawn = document.querySelector("#storybook-root > *, #storybook-docs > *, .sb-show-errordisplay, .sb-show-nopreview");
          const moving = document.getAnimations().some((a) => a.playState === "running" && Number(a.effect?.getComputedTiming().endTime) < 1000);
          // Calm for a moment: a dialog a story opens itself moves a frame or two later.
          const calm = window as unknown as { calmSince?: number };
          if (!drawn || document.fonts.status !== "loaded" || moving) delete calm.calmSince;
          else calm.calmSince ??= performance.now();
          return calm.calmSince !== undefined && performance.now() - calm.calmSince > 150;
        }, undefined, { timeout: 15_000 });
      }
      return response;
    };
    await use(page);
  },
});
