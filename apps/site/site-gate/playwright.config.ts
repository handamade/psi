import { defineConfig } from "@playwright/test";

/**
 * The public site's own gate (D76). Deliberately NOT `vr`:
 * no screenshot assertions, so it is platform-independent and runs locally.
 * `vr` stays CI-only because its baselines are ubuntu renders.
 *
 * Requires `pnpm --dir apps/site build` first — the webServer serves dist/.
 */
export default defineConfig({
  testDir: ".",
  timeout: 30_000,
  retries: 0,
  workers: 2,
  use: { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 },
  webServer: {
    // By default `serve` answers a folder without an index.html with a directory listing
    // and status 200, where production answers 404. /docs/components/ was a live 404 that
    // the link check passed for that reason. serve.json turns the listing off.
    command: "npx serve -l 6210 -c ../site-gate/serve.json ../dist",
    port: 6210,
    reuseExistingServer: !process.env.CI,
  },
});
