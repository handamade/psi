// D148: `pnpm release:status` prints what is waiting to be released and for
// how long. With --ci, a changeset waiting WARN_DAYS or more is a GitHub
// warning annotation, and one waiting FAIL_DAYS or more is an error that fails
// the job: cut the release. The logic lives in tools/lib/release-status.mjs.
//
// Ages come from git history, so CI's checkout needs fetch-depth: 0. In a
// shallow clone every file looks as if it was added by the one commit there.
import { execFileSync } from "node:child_process";
import { readdirSync, readFileSync } from "node:fs";
import { changesetBump, isChangesetFile, statusReport } from "./lib/release-status.mjs";
import { sectionProblem } from "./lib/upgrade-notes.mjs";

// 10 and 21 until 2026-12-22; raised because a release now carries more (D148).
const WARN_DAYS = 30;
const FAIL_DAYS = 45;

const ci = process.argv.includes("--ci");
const git = (...args) => execFileSync("git", args, { encoding: "utf8" }).trim();

const changesets = readdirSync(".changeset")
  .filter(isChangesetFile)
  .sort()
  .map((file) => {
    const path = `.changeset/${file}`;
    // The newest addition: a consumed changeset's name can come back later.
    const added = git("log", "-1", "--diff-filter=A", "--format=%cs", "--", path) || null;
    const text = readFileSync(path, "utf8");
    return { file, bump: changesetBump(text), added, unnoted: sectionProblem({ file, text }) !== null };
  });

const current = JSON.parse(readFileSync("packages/react/package.json", "utf8")).version;
const today = new Date().toISOString().slice(0, 10);
const report = statusReport({ changesets, current, today, warnDays: WARN_DAYS, failDays: FAIL_DAYS });

for (const line of report.lines) console.log(line);
for (const w of report.warnings) {
  console.log(ci ? `::warning file=.changeset/${w.file}::${w.message}` : `release-status: WARNING: ${w.message}`);
}
for (const f of report.failures) {
  console.log(ci ? `::error file=.changeset/${f.file}::${f.message}` : `release-status: OVERDUE: ${f.message}`);
}
if (ci && report.failures.length > 0) process.exit(1);
