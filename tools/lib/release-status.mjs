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
 * failures at `failDays`; a failure is not also a warning. A changeset with
 * `unnoted` set warns that it still needs its upgrade notes (D183).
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
    if (c.unnoted) {
      warnings.push({
        file: c.file,
        message: `${c.file} has no upgrade notes; write them before the release (.changeset/README.md).`,
      });
    }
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
