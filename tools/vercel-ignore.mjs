// D150: Vercel's ignoreCommand (vercel.json). Exit 1 builds, exit 0 skips.
// The decision lives in tools/lib/deploy-gate.mjs. It reads only the files in
// .changeset/, so Vercel's shallow clone is enough. It runs before
// `pnpm install`, so it imports nothing outside node:* and tools/lib.
//
// No try/catch on purpose: if this script throws, Node exits 1 and Vercel
// builds. That is the behaviour before D150, so a broken gate never blocks
// the site.
import { readdirSync, readFileSync } from "node:fs";
import { shouldBuild } from "./lib/deploy-gate.mjs";

const changesets = readdirSync(".changeset")
  .filter((file) => file.endsWith(".md"))
  .map((file) => ({ file, text: readFileSync(`.changeset/${file}`, "utf8") }));

const { build, reason } = shouldBuild({ vercelEnv: process.env.VERCEL_ENV, changesets });
console.log(reason);
process.exit(build ? 1 : 0);
