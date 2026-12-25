import { defineConfig } from "@playwright/test";
import base from "./playwright.config.ts";

/**
 * D218: the behaviour specs in Firefox and WebKit. A config of its own, because
 * a named project puts its name in every snapshot's file name, and `vr`'s
 * baselines are named without one. Screenshots stay with `vr`, in Chromium.
 *
 *   pnpm test:browsers                    both
 *   pnpm test:browsers --project=webkit   one
 *
 * Playwright's WebKit is not Safari: vr/README.md says where that matters.
 */
export default defineConfig({
  ...base,
  // Gives the specs a `page.goto` that waits until the story is drawn.
  tsconfig: "./tsconfig.browsers.json",
  testMatch: "*.interaction.spec.ts",
  grepInvert: process.env.PSI_SWEEPS === "skip" ? /@sweep/ : undefined,
  // One long file would otherwise keep one worker busy after the rest are done.
  fullyParallel: true,
  // One runner in a hurry must not stop a pull request: a spec that fails and
  // then passes is reported by name, not hidden. A fault fails both times.
  retries: process.env.CI ? 1 : 0,
  reporter: [[process.env.CI ? "dot" : "list"], ["./browser-report.ts"]],
  use: {
    ...base.use,
    // PSI_VR_CHROMIUM names a Chromium.
    launchOptions: {},
  },
  projects: [
    { name: "firefox", use: { browserName: "firefox" } },
    { name: "webkit", use: { browserName: "webkit" } },
  ],
});
