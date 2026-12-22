# Releases are planned as milestones, and CI fails a changeset left unreleased for 21 days (D148)

Date: 2026-11-29. Status: **Implemented** on branch `d148-release-milestones`.

**Amended 2026-12-22:** the owner chose fewer, larger releases, so a changeset now
warns at **30 days** and fails CI at **45**. The 10 and 21 below are the original
numbers. The cost is that finished work can wait longer before anyone can use it.

Provenance: the rule *"Cut a release whenever `.changeset/` is non-empty and
`main` is green — don't let them pool"* was written after D53 sat merged but
unpublished across three decisions, with nothing to notice it. The rule fixed
that. It also made every merge a release:

- **Eleven minor releases in fifteen days.** 0.29.0 through 0.39.0 were tagged
  between 2026-11-13 and 2026-11-27, with three on 2026-11-17 and three on
  2026-11-18. Every one of them was a minor.
- **Each release carries the same fixed chores**, whatever is in it:
  - a release PR, plus its `apps/site/src/content/updates.ts` entry;
  - a browser 2FA approval per package, which needs the user at a terminal;
  - `pnpm verify:published`;
  - the Figma decision;
  - a register update;
  - worktree pruning;
  - and, every five releases, a generation-eval run.
- **The release is not a planning unit.** A consumer learns what changed one
  decision at a time, and nobody decides in advance what a release should
  contain.

The risk the old rule guarded against was never that a changeset waited. It
was that a changeset waited with nobody owning the wait. D148 keeps an owner
and a deadline, and drops the trigger on every merge.

D148 was free on 2026-11-29: the highest `## Decisions` entry in any spec is
D147 (#208), no open PR exists, and no branch or changeset names it. **Check
the number again when the PR opens.**

## Decisions

### D148: a release is a milestone planned in advance, cut when its planned work has merged; a defect that blocks a consumer is released at once; CI warns about a pending changeset after 10 days and fails after 21; the generation eval is required once per minor release

**A milestone is one minor release, planned in advance.** The private request
register gives each milestone:
- a target version;
- a theme in one line;
- the requests it will deliver, usually one or two decisions' worth.

The user sets and reorders milestones, the same way the register's Next list
is set today. The repository records no milestone and no request id. A
milestone shows up in the repo only as its release: its release PR title and
its `updates.ts` entry carry the theme.

**A release is cut when its milestone's planned work has merged and `main` is
green.** Merging a decision no longer starts a release. Its changeset waits on
`main` until the milestone is complete. Work merged in the meantime that
belongs to no milestone ships with whichever milestone is cut next. That is
fine, because changesets release whatever is pending.

**The fast lane: a defect that blocks a consumer is released at once.**
- *Blocks* means the consumer cannot ship, or cannot ship without a workaround
  it has said it cannot keep.
- `changeset version` releases everything pending, so a fast-lane release
  takes the milestone's merged work along with the fix.
- If only patch changesets are pending, it is a patch release.
- If a minor changeset is pending, the release becomes that milestone's minor,
  cut early. The milestone's unmerged requests move to the next milestone.

A hotfix branch cut from the last tag was the alternative. It was rejected:
- it is a second release path;
- `release-guard` refuses any branch but `main`;
- the fix would also have to be merged back to `main`.

At this project's pace, cutting the milestone early costs less than all of that.

**CI fails a changeset left unreleased for 21 days.** This is the backstop for
D53's failure, and it is measured, not remembered.
- A new script, `tools/release-status.mjs`, lists each pending changeset in
  `.changeset/` (every `*.md` except `README.md`). It shows the file, its bump
  type, the date the file was added (from git history), its age in days, and
  the version the pending changesets would produce.
- `pnpm release:status` runs it locally: it prints the list and exits 0.
- CI runs it with `--ci`, right after `check-docs-drift`:
  - **10 days or more:** a GitHub `::warning::` annotation that names the file
    and its age;
  - **21 days or more:** CI fails, and the message says to cut the release.

Why these two numbers:
- **10 days** fits one milestone at a steady pace, about a week of work plus
  review.
- **21 days** gives a milestone a week or more of slack before every PR
  breaks. It is still short enough to catch D53's case, a merged decision left
  unreleased while three more decisions landed on top of it.

A failure stops other PRs from merging until the release is cut. That is
intended: the release is the overdue work. The release PR deletes the
changesets it consumes, so it passes the check itself.

How the age is computed:
- The "added" date is the commit date of the **newest** commit that added the
  file (`git log -1 --diff-filter=A --format=%cs -- <file>`). The newest one
  matters because a consumed changeset's name can be used again later, and the
  file then has two additions in its history.
- CI's checkout gains `fetch-depth: 0`, because a shallow clone has no history
  to read.
- On a PR, the PR's own changeset is added today, at age 0.
- A changeset that is edited later keeps its first date, because the wait
  started when the work merged.

The script follows D144's pattern. The decisions live in pure functions in
`tools/lib/release-status.mjs`: the changesets in, the dates and today's date as
arguments, and the report and exit status out. They are tested in
`tools/lib/release-status.test.mjs`. `tools/release-status.mjs` is the thin
script around them that reads git and the folder.

**The generation eval is required once per minor release, not once per five
releases.**
- `evalFreshness` counts **distinct minor versions** (`major.minor`) tagged
  strictly after the newest run, instead of distinct versions. The limit goes
  from 5 to **1**.
- So a minor release is refused when the previous minor was tagged after the
  newest run.
- Patch releases do not count, and a patch release is never refused, so a
  fast-lane patch never waits for an eval. A fast-lane release that becomes a
  minor, because a minor changeset was pending, is a milestone cut early and
  needs a run like any minor.
- A run made the same day as a tag still covers it, as in D144.

D144 chose five releases because releases came in bursts of related work, and
one run at the end of a burst covered it. A milestone *is* that burst, now
named in advance, so one run per milestone matches D144's intent at the new
cadence. At the November pace, five releases took two days; one milestone takes
about a week.

**The Figma step moves to minor releases.** CLAUDE.md's step changes:
- *before:* "after every publish, bring the Figma library along, or say why not";
- *after:* "after every minor release". A patch release skips it.

`figmaWarning` is unchanged: it still warns when the stamp is more than one
minor behind, and with one minor per milestone that is already a check per
milestone. Worktree pruning stays after every release.

**CLAUDE.md's release section is rewritten** for all of the above:
- The "Cut a release whenever…" line is replaced by the milestone rule, the
  fast lane and the 21-day backstop.
- The `release-guard` sentence states one eval run per minor release, not five
  releases.
- The release steps gain the `updates.ts` entry: after `changeset version`, add
  the new version's entry at the top of
  `apps/site/src/content/updates.ts`, or `check-docs-drift` fails the release
  PR. This cost 0.37.0 and 0.39.0 a CI round each, and it is not written down
  anywhere a session reads before releasing.

## What changes

| File | Change |
| --- | --- |
| `tools/lib/release-status.mjs` | New. `isChangesetFile`, `changesetBump`, `ageInDays`, `nextVersion`, `statusReport({ changesets, current, today, warnDays, failDays })` returning `{ lines, warnings, failures }` |
| `tools/lib/release-status.test.mjs` | New. Bump parsing, ages at 9, 10, 20 and 21 days, the README excluded, an empty folder, next version for patch only, for minor and for a mix |
| `tools/release-status.mjs` | New. Reads `.changeset/` and git; `--ci` prints annotations and exits 1 on a failure |
| `package.json` | `"release:status": "node tools/release-status.mjs"` |
| `.github/workflows/ci.yml` | `fetch-depth: 0` on checkout; a `node tools/release-status.mjs --ci` step after `check-docs-drift` |
| `tools/lib/release-checks.mjs` | `evalFreshness` counts distinct minors; `releaseDates` keeps versions, and a helper groups them by minor |
| `tools/lib/release-checks.test.mjs` | The limit cases move to minors; a patch after the run does not count; same-day cover still holds |
| `tools/release-guard.mjs` | `EVAL_RELEASE_LIMIT` becomes `EVAL_MINOR_LIMIT = 1`, and the comment cites D148 |
| `CLAUDE.md` | The release section, as above; the decision range becomes D1–D148 |

No package changes, so **no changeset**. D148 changes the process, not a
published package.

## Not in scope

- **Release branches or a `next` dist-tag.** A pre-release channel would let a
  consumer try a milestone before it is cut, but it is a second publish path
  to maintain. No consumer has asked for one: the consumers pin a version and
  work around what they need. Revisit when a consumer asks.
- **Encoding milestones in the repository.** A `docs/milestones.json` read by
  the guard would let it check that a release matches its plan. The plan lives
  with the requests, in the register, and a copy in the repo would drift.
- **Automating the release.** Publishing still needs the user's browser 2FA.
  `release:status` tells a session when a release is due. It does not cut
  one.

## Follow-ups

- The first milestones are set in the register on the same day as this spec.
  0.40.0 already holds D147.
- If CI's 21-day failure ever fires, record how it went. A changeset that is
  meant to wait longer is a sign that its milestone was planned wrong, and the
  limit should not move to make room for it.
