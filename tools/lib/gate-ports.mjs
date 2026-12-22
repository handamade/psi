// The ports the two local browser gates serve their builds on: `vr` and
// `test:e2e` (apps/storybook/vr), and `test:site` (apps/site/site-gate).
//
// One port for every checkout let a second git worktree test the first one's
// build: Playwright found a server already answering and used it. So each
// checkout gets its own pair, from a hash of its path. The gates also never
// reuse a running server: should two paths ever hash to the same pair, the
// second run stops with "already used" instead of testing the wrong build.
import { createHash } from "node:crypto";
import { resolve } from "node:path";

const CHECKOUT = resolve(import.meta.dirname, "../..");

/**
 * @param {string} [checkout] absolute path of the checkout
 * @param {Record<string, string | undefined>} [env]
 * @returns {{ vr: number, site: number }}
 */
export function gatePorts(checkout = CHECKOUT, env = process.env) {
  // A CI runner holds one checkout, so its ports can stay fixed.
  if (env.CI) return { vr: 6208, site: 6210 };
  // 5000 pairs from 20000 to 29999: above every port browsers refuse to open,
  // below the ones macOS and Linux hand out to outgoing connections.
  const slot = createHash("sha256").update(checkout).digest().readUInt32BE(0) % 5000;
  return { vr: 20000 + slot * 2, site: 20001 + slot * 2 };
}
