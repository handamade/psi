import { defineConfig } from "@playwright/test";
import { gatePorts } from "../../../tools/lib/gate-ports.mjs";

const { site: port } = gatePorts();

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
  // D168: without this, Playwright runs each file's tests in one worker, so
  // docs.spec.ts ran serially in one of the two (152 of 156 s, measured
  // locally on 2026-12-08) while the other worker finished the other files
  // early. Every test opens its own page, so the order they run in cannot
  // change a result.
  fullyParallel: true,
  use: { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 },
  webServer: {
    // By default `serve` answers a folder without an index.html with a directory listing
    // and status 200, where production answers 404. /docs/components/ was a live 404 that
    // the link check passed for that reason. serve.json turns the listing off.
    command: `node ../../../tools/watch-server.mjs ../node_modules/.bin/serve -l ${port} --no-port-switching -c ../site-gate/serve.json ../dist`,
    port,
    // Never true: a server already on this port may be serving another checkout's build.
    reuseExistingServer: false,
  },
});
