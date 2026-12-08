# CI's wall time: browser gates only where a diff can reach a render, and `vr`'s stories in parallel (D167)

Date: 2026-12-08. Status: **Implemented** on branch `d167-ci-wall-time`.

## What was there

One job, `ci` (`.github/workflows/ci.yml`), runs every gate on every pull
request, and `protect-main` requires it with strict up-to-date checks. Measured
on 2026-12-08 over about 30 runs:

| Step | Time |
| --- | --- |
| whole job | 25–30 min |
| `pnpm vr` (1457 tests, 4 workers) | 15.4–17.8 min, every run |
| `pnpm test:site` | ~3 min |
| `pnpm test` | 1.5–2.3 min |
| `playwright install --with-deps chromium` | 0.6–1.5 min, sometimes 9.2 min |

A one-line docs PR (#251, `docs/figma-library.json` only) took ~62 min from
open to merge: one 30-min run, then `main` moved, and the strict policy forced
an update and a second 26-min run. CLAUDE.md still called that re-run "~5.5-min".

Three causes, each read from a run log:

1. **`vr` used one of its four workers for most of its run.** Playwright
   reported `Slow test file: apps/storybook/vr/stories.spec.ts (14.5m)` of
   17.8m. Without `fullyParallel` or a parallel `describe` mode, Playwright
   runs one file's tests in one worker, and `stories.spec.ts` generates ~1270
   of the 1457 tests. The 37 interaction specs shared the other three workers
   and finished early.
2. **Every PR ran the browser gates**, including ones whose diff no build
   reads: specs, plans, changesets, eval runs, the Figma stamp.
3. **The apt mirror is sometimes slow.** The 9.2-min install fetched 21.5 MB
   "in 8min 23s (42.8 kB/s)": the fonts and libraries `--with-deps` installs.

## Decisions

- **D167 — `vr`'s story screenshots run in parallel, a pull request whose diff
  reaches no render skips `vr` and `test:site`, and Playwright's apt files are
  cached.** The `vr` gate itself does not change: 0 differing pixels at
  threshold 0.02 (D89), on `ubuntu-24.04` (D112), for every diff that can
  reach a render and for every push to `main`.

  1. `stories.spec.ts` calls `test.describe.configure({ mode: "parallel" })`.
     Each test opens its own page, so order cannot reach a pixel. The first
     run under it passed all 1457 tests against the unchanged baselines. The
     interaction specs keep their default in-file order.
  2. `tools/ci-scope.mjs` reads the PR's diff (`base...head`) and writes `vr`
     and `site` outputs; the browser steps run only when theirs is true. The
     rules are in `tools/lib/ci-scope.mjs`, with tests. They list what is
     **inert**, never what is live, so a path nobody listed runs the full
     gate. Inert for both: `docs/`, `.changeset/`, `tools/generation-eval/`,
     and the root's `CLAUDE.md`, `README.md` and `TODOS.md`.
     `docs/superpowers/specs/` is inert for `vr` only: the site counts
     decisions from it for its home page (`apps/site/vite-plugin-psi-facts.ts`).
     Measured with `git grep` over `packages/`, `apps/`, `api/` and `tools/`.
     The job still runs and reports `ci`, so the ruleset is untouched. Build,
     drift, release status, unit tests and lint run on every diff.
  3. The install step restores `.deb` files into `/var/cache/apt/archives`
     before `playwright install --with-deps`, and caches the ones that match
     an installed package version afterwards. apt still resolves versions from
     a fresh index and only skips downloading a file it already holds with a
     matching checksum, so what is installed is unchanged. The cache key is a
     hash of the file list, saved only when it changes.

  Measured on this PR:

  | Run | Before | After |
  | --- | --- | --- |
  | docs-only diff (probe PR #254, `docs/figma-library.json`) | ~30 min | **3m37s** |
  | diff that reaches a render (this PR) | 25–30 min | **14m53s** |
  | `pnpm vr` inside it | 15.4–17.8 min | 9.0 min, 1457 passed |

  Weighed and not taken, for now:

  - **Shard `vr` across runners.** With all four workers busy, `vr` is
    CPU-bound on the 4-vCPU runner at 9 min. Four shards would cut it to about
    2.5 min each plus ~2.5 min of setup per shard, so ~6 min off a component
    PR. It needs an aggregate `ci` job over the shards and a merged
    `vr-baselines` artifact for the refresh workflow in `vr/README.md`. Worth
    its own change if 15 min still hurts.
  - **More `vr` workers on the same runner.** The runner has 4 vCPUs, so more
    workers only add contention.
  - **Playwright's Docker image** instead of `--with-deps`: a different font
    stack, so every baseline would move (D112).
  - **Skipping `build` and `test` on docs-only diffs.** `check-docs-drift`
    needs the manifest, and the site's facts test reads the specs. They cost
    ~2.5 min.

## Consequences

- A file that a build starts reading under an inert path has to come off the
  list in `tools/lib/ci-scope.mjs` in the same change, or diffs to it stop
  being screenshotted. The list's header says so, and CLAUDE.md's gate note
  names it.
- A workflow change is never inert: `.github/` runs everything, so a change to
  this mechanism is gated by the full run it might otherwise skip.
