# D148 Release Milestones Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Releases are cut per milestone instead of per merge. CI warns about a changeset left unreleased for 10 days and fails at 21. The generation eval is required once per minor release instead of once per five releases.

**Architecture:** This follows D144's pattern. Decisions are pure functions in `tools/lib/*.mjs`, tested by the `tools` vitest project. Thin scripts in `tools/*.mjs` read git and the file system. A new `release-status` pair reports pending changesets. The existing `release-checks` pair changes its eval count from versions to minors. CLAUDE.md's release section is rewritten to match.

**Tech Stack:** Node 24 ESM scripts (`.mjs`), Vitest (the `tools` project in `vitest.workspace.ts`; no config file, default `*.test.mjs` discovery), GitHub Actions.

Spec: `docs/superpowers/specs/2026-11-29-d148-release-milestones-design.md`.

## Global Constraints

- Warning threshold: **10 days**. Failure threshold: **21 days**. Both are inclusive (`age >= 10` warns, `age >= 21` fails).
- A changeset file is every `*.md` in `.changeset/` except `README.md`.
- A changeset's "added" date is the **newest** commit that added it: `git log -1 --diff-filter=A --format=%cs -- <path>`.
- The eval limit is **1 minor release** tagged strictly after the newest run. Patch releases are never refused by the eval check.
- A release tagged on the same day as a run counts as covered (unchanged from D144).
- The Figma warning (`figmaWarning`, `minorsBehind`) is **unchanged**.
- No changeset: D148 changes no published package.
- Nothing in the repo names the private register, a request id (`P` followed by digits), or a consumer.
- Node 24: run `node -v` before the first pnpm command; if it is not 24, run `nvm use`.
- Commits end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- Five gates, run from the repo root: `pnpm build && node tools/check-docs-drift.mjs && pnpm test && pnpm lint && pnpm --dir apps/site build && pnpm test:site`. Never run `pnpm vr` locally.

## File map

| File | Responsibility |
| --- | --- |
| `tools/lib/release-status.mjs` (new) | Pure: which files are changesets, a changeset's bump, ages, the next version, the report |
| `tools/lib/release-status.test.mjs` (new) | Tests for the above |
| `tools/release-status.mjs` (new) | Script: reads `.changeset/`, git dates, the current version; prints; `--ci` annotates and fails |
| `package.json` | `release:status` script |
| `.github/workflows/ci.yml` | `fetch-depth: 0`; the `--ci` step after `check-docs-drift` |
| `tools/lib/release-checks.mjs` | `minorReleaseDates`; `evalFreshness` counts minors and skips patch releases |
| `tools/lib/release-checks.test.mjs` | `evalFreshness` tests move to minors |
| `tools/release-guard.mjs` | `EVAL_MINOR_LIMIT = 1`, passes `released` to `evalFreshness` |
| `CLAUDE.md` | Release section rewritten; decision range D1–D148 |
| `docs/superpowers/specs/2026-11-29-d148-release-milestones-design.md` | Status → Implemented |

---

### Task 1: `tools/lib/release-status.mjs`, the pure report

**Files:**
- Create: `tools/lib/release-status.mjs`
- Test: `tools/lib/release-status.test.mjs`

**Interfaces:**
- Produces (used by Task 2):
  - `isChangesetFile(name: string): boolean`
  - `changesetBump(text: string): "patch" | "minor" | "major" | null`
  - `ageInDays(from: string, to: string): number`, both `YYYY-MM-DD`
  - `nextVersion(current: string, bumps: string[]): string | null`
  - `statusReport({ changesets: {file: string, bump: string|null, added: string|null}[], current: string, today: string, warnDays: number, failDays: number }): { lines: string[], warnings: {file, message}[], failures: {file, message}[] }`

- [ ] **Step 1: Write the failing tests**

Create `tools/lib/release-status.test.mjs`:

```js
import { describe, expect, it } from "vitest";
import { ageInDays, changesetBump, isChangesetFile, nextVersion, statusReport } from "./release-status.mjs";

describe("isChangesetFile", () => {
  it("takes every markdown file but the README", () => {
    expect(isChangesetFile("d147-focus-contract.md")).toBe(true);
    expect(isChangesetFile("README.md")).toBe(false);
    expect(isChangesetFile("config.json")).toBe(false);
  });
});

describe("changesetBump", () => {
  it("reads the bump from the front matter", () => {
    expect(changesetBump('---\n"@handamade/psi-react": minor\n---\n\nText.\n')).toBe("minor");
  });

  it("takes the largest bump when several packages are listed", () => {
    const text = '---\n"@handamade/psi-tokens": patch\n"@handamade/psi-react": minor\n---\n\nText.\n';
    expect(changesetBump(text)).toBe("minor");
  });

  it("accepts single quotes, no quotes and CRLF line ends", () => {
    expect(changesetBump("---\r\n'@handamade/psi-mcp': patch\r\n---\r\n")).toBe("patch");
    expect(changesetBump("---\n@handamade/psi-mcp: major\n---\n")).toBe("major");
  });

  it("returns null for an empty changeset or no front matter", () => {
    expect(changesetBump("---\n---\n\nNothing to release.\n")).toBeNull();
    expect(changesetBump("Just text.\n")).toBeNull();
  });
});

describe("ageInDays", () => {
  it("counts whole days between two dates", () => {
    expect(ageInDays("2026-11-27", "2026-11-27")).toBe(0);
    expect(ageInDays("2026-11-27", "2026-12-07")).toBe(10);
    expect(ageInDays("2026-11-30", "2026-12-01")).toBe(1);
  });
});

describe("nextVersion", () => {
  it("applies the largest pending bump", () => {
    expect(nextVersion("0.39.0", ["patch"])).toBe("0.39.1");
    expect(nextVersion("0.39.2", ["patch", "minor"])).toBe("0.40.0");
    expect(nextVersion("0.39.2", ["minor", "major"])).toBe("1.0.0");
  });

  it("returns null when nothing bumps", () => {
    expect(nextVersion("0.39.0", [])).toBeNull();
  });
});

describe("statusReport", () => {
  const base = { current: "0.39.0", today: "2026-12-18", warnDays: 10, failDays: 21 };
  const cs = (file, added, bump = "minor") => ({ file, bump, added });

  it("says nothing is pending for an empty folder", () => {
    const r = statusReport({ ...base, changesets: [] });
    expect(r.lines).toEqual(["release-status: nothing pending; 0.39.0 is current"]);
    expect(r.warnings).toEqual([]);
    expect(r.failures).toEqual([]);
  });

  it("leads with the count and the next version, then one line per changeset, oldest first", () => {
    const r = statusReport({ ...base, changesets: [cs("b.md", "2026-12-15", "patch"), cs("a.md", "2026-12-10")] });
    expect(r.lines[0]).toBe("release-status: 2 pending changesets; the next release is 0.40.0 (from 0.39.0)");
    expect(r.lines[1]).toContain("a.md");
    expect(r.lines[1]).toContain("8 days");
    expect(r.lines[2]).toContain("b.md");
  });

  it("is quiet at 9 days and warns at 10", () => {
    expect(statusReport({ ...base, changesets: [cs("a.md", "2026-12-09")] }).warnings).toEqual([]);
    const r = statusReport({ ...base, changesets: [cs("a.md", "2026-12-08")] });
    expect(r.warnings).toHaveLength(1);
    expect(r.warnings[0].file).toBe("a.md");
    expect(r.warnings[0].message).toContain("10 days");
    expect(r.failures).toEqual([]);
  });

  it("still only warns at 20 days and fails at 21, saying to cut the release", () => {
    expect(statusReport({ ...base, changesets: [cs("a.md", "2026-11-28")] }).failures).toEqual([]);
    const r = statusReport({ ...base, changesets: [cs("a.md", "2026-11-27")] });
    expect(r.failures).toHaveLength(1);
    expect(r.failures[0].message).toContain("21 days");
    expect(r.failures[0].message).toContain("Cut the release");
    expect(r.warnings).toEqual([]);
  });

  it("treats a changeset not yet in git history as added today", () => {
    const r = statusReport({ ...base, changesets: [cs("new.md", null)] });
    expect(r.lines[1]).toContain("0 days");
    expect(r.warnings).toEqual([]);
  });

  it("reports when pending changesets bump nothing", () => {
    const r = statusReport({ ...base, changesets: [cs("empty.md", "2026-12-18", null)] });
    expect(r.lines[0]).toBe("release-status: 1 pending changeset; no package version changes (from 0.39.0)");
  });
});
```

- [ ] **Step 2: Run the tests to verify they fail**

Run: `pnpm vitest run tools/lib/release-status.test.mjs`
Expected: FAIL, because `./release-status.mjs` cannot be resolved.

- [ ] **Step 3: Write the implementation**

Create `tools/lib/release-status.mjs`:

```js
// D148: what is waiting to be released, and for how long. Kept pure so it
// tests without git or a file system; tools/release-status.mjs feeds it real
// data.

const BUMPS = ["patch", "minor", "major"];
const FRONT_MATTER = /^---\n([\s\S]*?)\n?---/;
const ENTRY = /^\s*["']?[^"':\s]+["']?\s*:\s*(patch|minor|major)\s*$/;

/** Changeset files in `.changeset/`: every markdown file but the README. */
export function isChangesetFile(name) {
  return name.endsWith(".md") && name !== "README.md";
}

/** The largest bump a changeset's front matter asks for, or null when it asks for none. */
export function changesetBump(text) {
  const m = text.replace(/\r\n/g, "\n").match(FRONT_MATTER);
  if (!m) return null;
  let best = -1;
  for (const line of m[1].split("\n")) {
    const e = line.match(ENTRY);
    if (e) best = Math.max(best, BUMPS.indexOf(e[1]));
  }
  return best < 0 ? null : BUMPS[best];
}

/** Whole days from `from` to `to`, both `YYYY-MM-DD`, counted in UTC. */
export function ageInDays(from, to) {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);
}

/**
 * The version the pending bumps produce from `current`, or null when nothing
 * bumps. Changesets applies semver's increment, so a major from 0.x is 1.0.0.
 */
export function nextVersion(current, bumps) {
  const [maj, min, pat] = current.split(".").map(Number);
  if (bumps.includes("major")) return `${maj + 1}.0.0`;
  if (bumps.includes("minor")) return `${maj}.${min + 1}.0`;
  if (bumps.includes("patch")) return `${maj}.${min}.${pat + 1}`;
  return null;
}

/**
 * The report `pnpm release:status` prints. A changeset not yet in git history
 * (`added: null`) counts as added today. Warnings start at `warnDays`,
 * failures at `failDays`; a failure is not also a warning.
 */
export function statusReport({ changesets, current, today, warnDays, failDays }) {
  const warnings = [];
  const failures = [];
  if (changesets.length === 0) {
    return { lines: [`release-status: nothing pending; ${current} is current`], warnings, failures };
  }

  const dated = changesets
    .map((c) => ({ ...c, added: c.added ?? today }))
    .sort((a, b) => (a.added === b.added ? (a.file < b.file ? -1 : 1) : a.added < b.added ? -1 : 1));

  const next = nextVersion(current, dated.map((c) => c.bump).filter(Boolean));
  const count = `${dated.length} pending changeset${dated.length === 1 ? "" : "s"}`;
  const lines = [
    next
      ? `release-status: ${count}; the next release is ${next} (from ${current})`
      : `release-status: ${count}; no package version changes (from ${current})`,
  ];

  for (const c of dated) {
    const age = ageInDays(c.added, today);
    lines.push(`  ${c.file}  ${c.bump ?? "no bump"}  added ${c.added}  ${age} days`);
    const waited = `${c.file} has waited ${age} days since ${c.added}`;
    if (age >= failDays) {
      failures.push({
        file: c.file,
        message: `${waited} (limit ${failDays} days). Cut the release: CLAUDE.md, "Branches and releases".`,
      });
    } else if (age >= warnDays) {
      warnings.push({ file: c.file, message: `${waited}; a release is due before ${failDays} days.` });
    }
  }
  return { lines, warnings, failures };
}
```

- [ ] **Step 4: Run the tests to verify they pass**

Run: `pnpm vitest run tools/lib/release-status.test.mjs`
Expected: PASS, every test.

- [ ] **Step 5: Commit**

```bash
git add tools/lib/release-status.mjs tools/lib/release-status.test.mjs
git commit -m "feat(tools): release-status reports pending changesets, their age and the next version (D148)

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 2: the `release-status` script, `pnpm release:status`, and the CI step

**Files:**
- Create: `tools/release-status.mjs`
- Modify: `package.json` (the `scripts` block, next to `"release"`)
- Modify: `.github/workflows/ci.yml` (the checkout step, and after the `check-docs-drift` step)

**Interfaces:**
- Consumes: `isChangesetFile`, `changesetBump`, `statusReport` from Task 1.
- Produces: `node tools/release-status.mjs [--ci]`; exit 1 only with `--ci` and at least one failure.

- [ ] **Step 1: Write the script**

Create `tools/release-status.mjs`:

```js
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

const WARN_DAYS = 10;
const FAIL_DAYS = 21;

const ci = process.argv.includes("--ci");
const git = (...args) => execFileSync("git", args, { encoding: "utf8" }).trim();

const changesets = readdirSync(".changeset")
  .filter(isChangesetFile)
  .sort()
  .map((file) => {
    const path = `.changeset/${file}`;
    // The newest addition: a consumed changeset's name can come back later.
    const added = git("log", "-1", "--diff-filter=A", "--format=%cs", "--", path) || null;
    return { file, bump: changesetBump(readFileSync(path, "utf8")), added };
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
```

- [ ] **Step 2: Add the package script**

In `package.json`, add this line right after the `"release": …` line in `scripts`:

```json
    "release:status": "node tools/release-status.mjs",
```

Keep the JSON valid: the `"release"` line above it needs a trailing comma if it had none.

- [ ] **Step 3: Run it against the real repo**

Run: `pnpm release:status`
Expected: exit 0. The first line reads `release-status: 1 pending changeset; the next release is 0.40.0 (from 0.39.0)`, or whatever `main` holds on the day. A line follows for each pending changeset with its bump, its added date and its age. `.changeset/d147-focus-contract.md` shows `minor` and `added 2026-11-27`.

Run: `node tools/release-status.mjs --ci; echo "exit $?"`
Expected: the same lines, then `exit 0`. On 2026-12-07 or later, D147's changeset would also print a `::warning file=.changeset/d147-focus-contract.md::…` line, and that is correct.

- [ ] **Step 4: Add the CI step and the full-history checkout**

In `.github/workflows/ci.yml`, change the checkout step from:

```yaml
      - uses: actions/checkout@v4
```

to:

```yaml
      # D148: release-status dates each changeset from git history; a shallow
      # clone would date every file to its one commit.
      - uses: actions/checkout@v4
        with:
          fetch-depth: 0
```

Then, directly after these lines:

```yaml
      # Hand-written prose must agree with the generated manifest
      - run: node tools/check-docs-drift.mjs
```

add:

```yaml

      # D148: a changeset waiting 10 days warns, and 21 days fails: cut the release
      - run: node tools/release-status.mjs --ci
```

- [ ] **Step 5: Commit**

```bash
git add tools/release-status.mjs package.json .github/workflows/ci.yml
git commit -m "feat(tools): pnpm release:status, and CI fails a changeset left unreleased for 21 days (D148)

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

- [ ] **Step 6: Prove the failure path with a temporary old changeset**

This checks that `--ci` exits 1. The probe commit is removed in Step 7. Run it only with a clean working tree (`git status --porcelain` prints nothing), because Step 7 uses `reset --hard`.

```bash
printf -- '---\n"@handamade/psi-react": patch\n---\n\nTemporary.\n' > .changeset/zz-age-probe.md
git add .changeset/zz-age-probe.md
GIT_COMMITTER_DATE="2026-10-01T12:00:00Z" git commit -q -m "probe" --no-verify
node tools/release-status.mjs --ci; echo "exit $?"
```

Expected: an `::error file=.changeset/zz-age-probe.md::zz-age-probe.md has waited N days since 2026-10-01 (limit 21 days). Cut the release: …` line, then `exit 1`.

- [ ] **Step 7: Remove the probe**

```bash
git reset --hard HEAD~1
git log -1 --oneline
ls .changeset
```

Expected: `git log -1` shows the Step 5 commit, and `zz-age-probe.md` is no longer in `.changeset/`. Nothing about the probe is committed or pushed.

---

### Task 3: the generation eval is required once per minor release

**Files:**
- Modify: `tools/lib/release-checks.mjs` (add `minorReleaseDates`; rewrite `evalFreshness`)
- Modify: `tools/lib/release-checks.test.mjs` (the `evalFreshness` describe block; the import line)
- Modify: `tools/release-guard.mjs` (constant, comment, call)

**Interfaces:**
- Consumes: the existing `releaseDates(tagLines): Map<version, date>` and `newestRun(filenames)`, both unchanged.
- Produces:
  - `minorReleaseDates(tagLines): Map<"major.minor", date>`, keyed by minor, at the earliest date of any version in that minor.
  - `evalFreshness({ runFiles, tagLines, limit, released }): { ok, newest, since, message }`. `released` is the version being released. A patch release (`x.y.z` with `z > 0`) returns `ok: true` without counting.

- [ ] **Step 1: Rewrite the `evalFreshness` tests**

In `tools/lib/release-checks.test.mjs`, change the import line to:

```js
import { evalFreshness, figmaWarning, minorReleaseDates, minorsBehind, newestRun, releaseDates } from "./release-checks.mjs";
```

Replace the whole `describe("evalFreshness", …)` block with:

```js
describe("minorReleaseDates", () => {
  it("keys by minor, at the earliest date of any version in it", () => {
    const lines = [...release("0.40.0", "2026-12-05"), ...release("0.40.1", "2026-12-07"), ...release("0.41.0", "2026-12-12")];
    expect([...minorReleaseDates(lines)]).toEqual([
      ["0.40", "2026-12-05"],
      ["0.41", "2026-12-12"],
    ]);
  });
});

describe("evalFreshness", () => {
  const tags = [
    ...release("0.39.0", "2026-11-27"),
    ...release("0.40.0", "2026-12-05"),
    ...release("0.40.1", "2026-12-07"),
  ];

  it("passes a minor release when no minor was tagged after the run", () => {
    const r = evalFreshness({ runFiles: ["2026-12-05.md"], tagLines: tags, limit: 1, released: "0.41.0" });
    expect(r).toMatchObject({ ok: true, since: 0, newest: "2026-12-05.md" });
  });

  it("does not count a patch tagged after the run", () => {
    const r = evalFreshness({ runFiles: ["2026-12-06.md"], tagLines: tags, limit: 1, released: "0.41.0" });
    expect(r).toMatchObject({ ok: true, since: 0 });
  });

  it("refuses a minor release when a minor was tagged after the run, naming the run and how to log one", () => {
    const r = evalFreshness({ runFiles: ["2026-11-18.md", "2026-11-27.md"], tagLines: tags, limit: 1, released: "0.41.0" });
    expect(r.ok).toBe(false);
    expect(r.since).toBe(1);
    expect(r.message).toContain("runs/2026-11-27.md");
    expect(r.message).toContain("1 minor release");
    expect(r.message).toContain("PROMPT.md");
    expect(r.message).toContain("RUBRIC.md");
  });

  it("refuses a major release the same way", () => {
    const r = evalFreshness({ runFiles: ["2026-11-27.md"], tagLines: tags, limit: 1, released: "1.0.0" });
    expect(r.ok).toBe(false);
  });

  it("never refuses a patch release, even with a stale run", () => {
    const r = evalFreshness({ runFiles: ["2026-08-07.md"], tagLines: tags, limit: 1, released: "0.40.2" });
    expect(r.ok).toBe(true);
    expect(r.message).toContain("patch release");
  });

  it("refuses a minor release when there is no run at all", () => {
    const r = evalFreshness({ runFiles: [], tagLines: tags, limit: 1, released: "0.41.0" });
    expect(r).toMatchObject({ ok: false, newest: null });
    expect(r.message).toContain("PROMPT.md");
  });
});
```

Leave the `newestRun`, `releaseDates`, `minorsBehind` and `figmaWarning` blocks as they are.

- [ ] **Step 2: Run the tests to verify they fail**

Run: `pnpm vitest run tools/lib/release-checks.test.mjs`
Expected: FAIL. `minorReleaseDates` is not exported, and the patch and minor cases do not behave as expected.

- [ ] **Step 3: Implement**

In `tools/lib/release-checks.mjs`, change the header comment's first line from `// D144: the release guard's freshness checks, kept pure so they test without` to:

```js
// D144, D148: the release guard's freshness checks, kept pure so they test without
```

Add after `releaseDates`:

```js
/**
 * Release dates by minor (`major.minor`), at the earliest date of any version
 * in that minor, so a later patch never moves its minor's date (D148).
 */
export function minorReleaseDates(tagLines) {
  const dates = new Map();
  for (const [version, date] of releaseDates(tagLines)) {
    const minor = version.split(".").slice(0, 2).join(".");
    const prev = dates.get(minor);
    if (!prev || date < prev) dates.set(minor, date);
  }
  return dates;
}
```

Replace the whole `evalFreshness` function and its doc comment with:

```js
/**
 * D148: a minor or major release is refused when `limit` or more minor
 * releases were tagged strictly after the newest run's date; with limit 1,
 * every milestone gets a run. A release tagged the same day as a run counts as
 * covered: runs are made against what was published that day. A patch release
 * is never refused, so the fast lane never waits for an eval.
 */
export function evalFreshness({ runFiles, tagLines, limit, released }) {
  const [, , patch] = parse(released) ?? [];
  if (patch > 0) {
    return {
      ok: true,
      newest: newestRun(runFiles)?.file ?? null,
      since: 0,
      message: `${released} is a patch release; the generation eval is checked on minor releases`,
    };
  }
  const run = newestRun(runFiles);
  if (!run) {
    return {
      ok: false,
      newest: null,
      since: Infinity,
      message: `no generation-eval run is logged in tools/generation-eval/runs/. ${HOW_TO_LOG}`,
    };
  }
  const since = [...minorReleaseDates(tagLines).values()].filter((d) => d > run.date).length;
  const ok = since < limit;
  const minors = `${since} minor release${since === 1 ? "" : "s"}`;
  return {
    ok,
    newest: run.file,
    since,
    message: ok
      ? `generation eval runs/${run.file} covers this release (${minors} since, limit ${limit})`
      : `the newest generation-eval run is runs/${run.file}, and ${minors} ` +
        `${since === 1 ? "has" : "have"} been tagged since (limit ${limit}). ${HOW_TO_LOG}`,
  };
}
```

`parse` is declared lower in the same module as a function declaration, so it is hoisted and safe to call here.

- [ ] **Step 4: Update the guard**

In `tools/release-guard.mjs`:

Replace the comment block lines

```js
// D144 adds two freshness checks: a refusal when EVAL_RELEASE_LIMIT or more
// releases have shipped since the newest generation-eval run, and a warning
// (never a refusal) when the Figma library's stamp trails the release by more
// than one minor. The logic lives in tools/lib/release-checks.mjs.
```

with

```js
// D144 adds two freshness checks: a refusal tied to the newest generation-eval
// run, and a warning (never a refusal) when the Figma library's stamp trails
// the release by more than one minor. D148 counts minors, not releases: a
// minor or major release is refused once EVAL_MINOR_LIMIT minor releases have
// been tagged since the newest run, and a patch release is never refused.
// The logic lives in tools/lib/release-checks.mjs.
```

Replace `const EVAL_RELEASE_LIMIT = 5;` with `const EVAL_MINOR_LIMIT = 1;`.

Move the line `const released = JSON.parse(readFileSync("packages/react/package.json", "utf8")).version;` up so it sits directly before `const freshness = evalFreshness({`. Then change that call to:

```js
const freshness = evalFreshness({
  runFiles: readdirSync("tools/generation-eval/runs"),
  tagLines: git("for-each-ref", "--format=%(refname:short)%09%(creatordate:short)", "refs/tags").split("\n"),
  limit: EVAL_MINOR_LIMIT,
  released,
});
```

Remove the now-duplicate `const released = …` line further down, before the Figma check. That check still uses `released`.

- [ ] **Step 5: Run the tests to verify they pass**

Run: `pnpm vitest run tools/lib`
Expected: PASS: `release-checks`, `release-status` and the other tools tests.

Run: `node -e "import('./tools/lib/release-checks.mjs').then(m => console.log(m.evalFreshness({ runFiles: require('fs').readdirSync('tools/generation-eval/runs'), tagLines: require('child_process').execFileSync('git', ['for-each-ref', '--format=%(refname:short)%09%(creatordate:short)', 'refs/tags'], { encoding: 'utf8' }).split('\n'), limit: 1, released: '0.40.0' })))"`
Expected: `ok: false`, with `since: 2`: 0.38.0 (2026-11-19) and 0.39.0 (2026-11-27) were both tagged after the 2026-11-18 run. This is the real repo's state: 0.40.0 will need a run first. That is D148 working as specified.

- [ ] **Step 6: Commit**

```bash
git add tools/lib/release-checks.mjs tools/lib/release-checks.test.mjs tools/release-guard.mjs
git commit -m "feat(tools): the generation eval is required once per minor release, never for a patch (D148)

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 4: CLAUDE.md's release section, and the spec's status

**Files:**
- Modify: `CLAUDE.md` (four places: the decision range in the Workflow section; three bullets in "Branches and releases")
- Modify: `docs/superpowers/specs/2026-11-29-d148-release-milestones-design.md` (status line)

**Interfaces:**
- Consumes: the commands from Tasks 2–3 (`pnpm release:status`, `--ci`, the 10/21-day limits, one run per minor).

- [ ] **Step 1: Decision range**

In `CLAUDE.md`, replace `(decision log **D1–D144** in the specs)` with `(decision log **D1–D148** in the specs)`.

- [ ] **Step 2: Replace the release-cadence bullet**

Replace this whole bullet:

```markdown
- **Cut a release whenever `.changeset/` is non-empty and `main` is green** — don't let them pool. Four accumulated once and left D53 merged-but-unpublished across three decisions.
```

with:

```markdown
- **Releases are planned as milestones (D148).** A milestone is one minor release: a target version, a theme, and the requests it delivers, set by the user in the private register. **Cut the release when the milestone's planned work has merged and `main` is green**, not after each merge; work merged meanwhile that belongs to no milestone ships with the next one. **Fast lane:** a defect that blocks a consumer is released at once. `changeset version` takes everything pending, so with a minor changeset waiting the release becomes the milestone's minor, cut early, and the milestone's unmerged requests move to the next one. **Backstop:** `pnpm release:status` lists each pending changeset with its bump, the date it was added and its age, and the version they would produce. CI runs it with `--ci` after `check-docs-drift`: a changeset waiting **10 days** is a warning annotation, and **21 days fails CI** on every PR until the release is cut. The release PR consumes the changesets, so it passes. This replaces "cut a release whenever `.changeset/` is non-empty", which was written after D53 sat merged and unpublished across three decisions and then turned every merge into a release: eleven minors in fifteen days, 0.29.0 to 0.39.0.
```

- [ ] **Step 3: The Figma bullet**

Replace the bullet's opening `- **After every publish, bring the Figma library along, or say why not** (D144).` with:

```markdown
- **After every minor release, bring the Figma library along, or say why not** (D144; D148 made it per minor, and patch releases skip it).
```

Leave the rest of that bullet as it is.

- [ ] **Step 4: The release-steps bullet**

In the bullet that starts `- Release: branch \`release/psi-x.y.z\``, make two replacements.

1. Replace `` → `pnpm changeset version` → PR → `` with:

```markdown
→ `pnpm changeset version` → add the new version's entry at the top of `apps/site/src/content/updates.ts`, in consumer language, with the milestone's theme as its title (without it `check-docs-drift` fails the release PR, which cost 0.37.0 and 0.39.0 a CI round each) → PR →
```

2. Replace `and (D144) refuses when **5 or more releases** have been tagged since the newest run in \`tools/generation-eval/runs/\`: log a run (dispatch \`PROMPT.md\`, score with \`RUBRIC.md\`, write \`runs/<date>.md\`) before releasing. A release tagged the same day as a run counts as covered.` with:

```markdown
and (D144, D148) refuses a minor or major release when a minor release has been tagged since the newest run in `tools/generation-eval/runs/`, so every milestone gets one run: log a run (dispatch `PROMPT.md`, score with `RUBRIC.md`, write `runs/<date>.md`) before releasing. A patch release is never refused. A release tagged the same day as a run counts as covered.
```

- [ ] **Step 5: Spec status**

In `docs/superpowers/specs/2026-11-29-d148-release-milestones-design.md`, replace `Status: **Designed**, on branch \`d148-release-milestones\`.` with `Status: **Implemented** on branch \`d148-release-milestones\`.`

- [ ] **Step 6: Check that nothing names the register's ids or a consumer**

Run: `git diff origin/main -- CLAUDE.md docs tools .github package.json | grep -nE '^\+.*\bP[0-9]{2,3}\b'`
Expected: no output. Also read the added lines once for any consumer's or project's name: the private register and its consumers are never named here.

- [ ] **Step 7: Commit**

```bash
git add CLAUDE.md docs/superpowers/specs/2026-11-29-d148-release-milestones-design.md
git commit -m "docs: CLAUDE.md plans releases as milestones, with the 21-day backstop and one eval per minor (D148)

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 5: gates, PR, auto-merge

**Files:** none new.

- [ ] **Step 1: Re-check the decision number**

```bash
git fetch origin
git grep -nE '^### D148\b' origin/main -- docs/superpowers/specs
gh pr list --state open --json number,title,headRefName
```

Expected: no `### D148` on `origin/main`, and no open PR claiming D148. If either shows up, stop and report: the number has collided.

- [ ] **Step 2: Rebase and run the five gates**

```bash
node -v   # must be v24.x; otherwise: nvm use
git rebase origin/main
pnpm build && node tools/check-docs-drift.mjs && pnpm test && pnpm lint && pnpm --dir apps/site build && pnpm test:site
```

Expected: all five pass. Also run `pnpm release:status`, which should exit 0.

- [ ] **Step 3: Push and open the PR**

```bash
git push -u origin d148-release-milestones
gh pr create --base main --head d148-release-milestones \
  --title "Releases are planned as milestones, and CI fails a changeset left unreleased for 21 days (D148)" \
  --body "$(cat <<'EOF'
D148: a release is a milestone planned in advance, not a reaction to every merge.

- `pnpm release:status` lists pending changesets with bump, added date, age, and the next version. CI runs it with `--ci`: 10 days warns, 21 days fails.
- CI checks out full history (`fetch-depth: 0`) so ages come from git.
- The release guard requires a generation-eval run once per minor release (was: once per five releases). Patch releases are never refused, so the fast lane never waits.
- CLAUDE.md's release section: the milestone rule, the fast lane, the backstop, the Figma step per minor, and the missing `updates.ts` step.

No changeset: no published package changes.

Spec: `docs/superpowers/specs/2026-11-29-d148-release-milestones-design.md`. Plan: `docs/superpowers/plans/2026-11-29-d148-release-milestones.md`.

Note for the next release: the guard will refuse 0.40.0 until a generation-eval run is logged, because 0.38.0 and 0.39.0 were tagged after the newest run (2026-11-18).

🤖 Generated with [Claude Code](https://claude.com/claude-code)
EOF
)"
```

- [ ] **Step 4: Arm auto-merge and read it back**

```bash
gh pr merge <n> --auto --squash
gh pr view <n> --json autoMergeRequest
```

Expected: `autoMergeRequest.mergeMethod` is `SQUASH`. If it reads `null`, enable it with the GraphQL mutation:

```bash
gh api graphql -f query='mutation($id: ID!) { enablePullRequestAutoMerge(input: {pullRequestId: $id, mergeMethod: SQUASH}) { clientMutationId } }' -f id="$(gh pr view <n> --json id -q .id)"
```

Then read it back again.

- [ ] **Step 5: Confirm CI ran the new step**

When CI finishes, run `gh run view --log --job <ci job id> | grep -n "release-status"`.
Expected: the `release-status: … pending changeset…` line appears in the CI log, and the job is green.
