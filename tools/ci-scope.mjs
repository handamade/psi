// D167: tells CI's later steps which browser gates this pull request needs.
// Writes `vr`, `firefox`, `webkit` and `site` (true/false) to $GITHUB_OUTPUT; the rules live in
// tools/lib/ci-scope.mjs. BASE and HEAD are the pull request's base and head
// commits; on a push both are empty and every gate runs.
import { execFileSync } from "node:child_process";
import { appendFileSync } from "node:fs";
import { ciScope } from "./lib/ci-scope.mjs";

const { BASE, HEAD, GITHUB_OUTPUT, GITHUB_STEP_SUMMARY } = process.env;

// Three dots: what the branch changed since it left the base, not what the
// base did since. CI's checkout has fetch-depth 0, so the merge base is there.
const files =
  BASE && HEAD
    ? execFileSync("git", ["diff", "--name-only", `${BASE}...${HEAD}`], { encoding: "utf8" })
        .split("\n")
        .filter(Boolean)
    : null;

const scope = ciScope(files);
const lines = [
  files ? `${files.length} changed file(s).` : "No pull request diff: every gate runs.",
  `vr, firefox, webkit: ${scope.vr ? "runs" : "skipped, no changed file reaches Storybook"}`,
  `test:site: ${scope.site ? "runs" : "skipped, no changed file reaches the site"}`,
];
console.log(lines.join("\n"));

if (GITHUB_OUTPUT) appendFileSync(GITHUB_OUTPUT, Object.entries(scope).map(([gate, runs]) => `${gate}=${runs}\n`).join(""));
if (GITHUB_STEP_SUMMARY) appendFileSync(GITHUB_STEP_SUMMARY, `### CI scope (D167)\n\n${lines.map((l) => `- ${l}`).join("\n")}\n`);
