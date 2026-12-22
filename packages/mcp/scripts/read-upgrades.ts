import { readFile } from "node:fs/promises";
import { changelogUpgrades } from "../../../tools/lib/upgrade-notes.mjs";
import type { UpgradeEntry } from "../src/types.js";

/** D183: every release's upgrade notes, from the changelogs of the four
 * packages. react's comes first, so a release's notes start with its own. */
export async function readUpgrades(pkgsRoot: string): Promise<UpgradeEntry[]> {
  const read = (pkg: string) => readFile(`${pkgsRoot}${pkg}/CHANGELOG.md`, "utf8");
  return changelogUpgrades(await Promise.all(["react", "tokens", "charts", "mcp"].map(read)));
}
