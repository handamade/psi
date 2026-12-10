# CI's wall time, part two: `vr` across four runners and `test:site` beside it (D168)

Date: 2026-12-08. Status: **Implemented** on branch `d168-vr-shards`.

## What was there

After D167, one job, `ci`, ran every gate in a row. On the last two runs of a
diff that reaches a render (D167's own PR, run 48137171671, and the push to
`main` after it, run 48140307028):

| Step | PR run | `main` run |
| --- | --- | --- |
| whole job | 15m38s | 19m27s |
| setup, `pnpm install` | 31s | 16s |
| `pnpm build` | 45s | 65s |
| `pnpm test` | 90s | 141s |
| `playwright install --with-deps chromium` | 50s | 45s |
| `pnpm vr` (1457 tests, 4 workers) | 8m41s | 11m01s |
| `pnpm test:site` (79 tests, 2 workers) | 2m59s | 3m34s |
| `pnpm lint` | 11s | 15s |

`vr` keeps the runner's four vCPUs busy with its four workers (D167), so a
faster `vr` needs more runners. `test:site` was a second, separate waste:
locally, `docs.spec.ts` took 152 of the gate's 156 seconds, because Playwright
runs one file's tests in one worker and that file holds the gate's slowest
tests (73.5 s for every component page's axe pass, 35.7 s for the 320px
reflow sweep).

## Decisions

- **D168 — the gates run as parallel jobs under one `ci` check: `vr` in four
  shards, `test:site` on its own runner with its tests fully parallel, and
  the rest in a `checks` job.** The `vr` gate itself does not change: 0
  differing pixels at threshold 0.02 (D89), on `ubuntu-24.04` (D112), for
  every diff that can reach a render and every push to `main`.

  1. **Jobs.** `checks` runs build, docs drift, release status, unit tests
     and lint, in the order they always ran. A `browser` matrix runs
     `vr 1/4` … `vr 4/4` (`pnpm vr --shard=<i>/4`, 364–365 tests each) and
     `site` (`pnpm test:site`). `fail-fast` is off, so one failing shard does
     not cancel the others, whose renders a baseline refresh also needs.
  2. **Each browser job builds for itself.** A shared build job would put its
     own ~1.5 min and an artifact upload and download in front of every
     shard; building in each job costs only parallel runner time. Every run
     already rendered a fresh build, so this is the render `vr` has always
     compared.
  3. **The required check is still a job named `ci`.** It needs `checks` and
     `browser`, runs unless the run was cancelled, and fails unless both
     results are `success`. Scope never skips a job: as in D167, a browser
     job whose gate the diff cannot reach skips its steps and succeeds, so a
     skipped or cancelled job reaching `ci` is a fault, never a pass. The
     `protect-main` ruleset is untouched.
  4. **One `vr-baselines` artifact.** Each failing shard uploads
     `vr-baselines-<n>`; `ci` merges them into `vr-baselines` with
     `actions/upload-artifact/merge@v4` and deletes the parts, so
     `vr/README.md`'s refresh steps still download one artifact with the same
     layout. The merge is `continue-on-error`; the README says how to take
     the parts if it did not run.
  5. **The apt cache.** Every browser job restores D167's `.deb` cache; only
     the first job (`vr 1/4`) saves it, so five jobs never race for one key.
     The slow-mirror risk is per job: a cache hit downloads 0 B of `.deb`
     files and only the package index, so five installs cost what one did.
     When the package set moves and the cache misses, all five download at
     once until the next run saves the new set.
     A slow mirror is not the only apt fault. In run 48173758643, `vr 4/4`'s
     runner listed no Ubuntu mirror at all, only `packages.microsoft.com`, so
     `playwright install --with-deps` could not find a single font package and
     the job failed on the same image the other three shards passed on. Five
     installs a run make that five times as likely to hit, and a cache does not
     help apt resolve names. So when that install fails, the step installs the
     cached files this image lacks or has older with
     `dpkg -i --auto-deconfigure`, then runs `playwright install chromium`
     without `--with-deps`. Those are the same packages, at the same versions,
     that a full run left installed. With no cache, the job still fails.
     The flag is needed because the cache upgrades as well as adds:
     `libasound2-data` 0.6 breaks the image's `libasound2t64` 0.5, and plain
     `dpkg -i` refuses to deconfigure it, where apt passes the flag itself. A
     probe PR that deletes the runner's Ubuntu apt sources failed all five
     browser jobs on that error (run 48191890279) and passed them with the
     flag (run 48264328972: all five took the fallback, `vr` passed at 0 px).
  6. **`test:site` runs `fullyParallel`** (`apps/site/site-gate/playwright.config.ts`).
     Every test opens its own page; none uses `serial`, `beforeAll` or
     module-level state that a test writes. Locally: 156 s → 102 s, 79 passed,
     twice in a row.

  Measured on this PR (runs 48169978674 and 48172336657; the docs-only row
  is probe PR #256, one blank line in a plan, opened against this branch):

  | Run | Before | After |
  | --- | --- | --- |
  | diff that reaches a render | 15m38s (PR), 19m27s (`main`) | **5m18s, 5m24s** |
  | `vr` | 8m41s, one runner | 110–193 s per shard |
  | `test:site` | 2m59s | 2m18s, 2m25s |
  | `checks` (build, drift, unit tests, lint) | inside the 15m38s | 2m55s–3m59s |
  | docs-only diff | 3m37s | **3m25s** (browser jobs 6–11 s each) |

  Each browser job spends about 2 min before its gate starts: ~15 s of
  checkout and setup, 45–65 s building, 42–52 s installing Chromium. The
  slowest shard sets the time, and it is always `vr 4/4` (172–193 s against
  110–127 s for `vr 1/4`): Playwright splits by test count, not duration, and
  the last shard holds the full-page token specimens. `vr 1/4` holds the
  interaction specs.

  The failure path was run once on purpose: two baselines swapped for other
  stories' images, one in `vr 3/4` and one in `vr 4/4` (run 48171132409, then
  reverted). Both shards failed, the other two ran to the end, `ci` failed
  with `checks: success`, `browser: failure`, and the run kept one artifact,
  `vr-baselines` (10.4 MB), whose `test-results/` held both `-actual.png`
  files at the paths `vr/README.md` names.

  Weighed and not taken:

  - **Sharding `test:site`.** With its default grouping by file, `--shard=1/2`
    put `docs.spec.ts` and `explore.spec.ts` (168 s) in one shard and
    `site.spec.ts` (34 s) in the other. `fullyParallel` on one runner gets
    most of the gain with no extra runner; its floor is the 73.5 s test.
  - **A shared build job with `storybook-static` passed as an artifact.**
    Slower on the critical path (item 2).
  - **A separate scope job that skips browser jobs.** Adds a job hop to every
    run, and makes "skipped" a legitimate result `ci` would have to tell from
    a fault.
  - **More shards.** Each shard carries ~2 min of setup, build and install
    that sharding cannot split, so a fifth shard saves under 40 s.
  - **Building while Chromium installs**, in the background of one step. It
    would take ~45 s off every browser job, at the cost of a step that hides
    one of two failures. Worth its own change if 5.5 min still hurts.

## Consequences

- A required check named anything but `ci` would need a ruleset change; the
  workflow's header comment says so, and the aggregate's id must stay `ci`.
- A new browser gate joins the `browser` matrix, or gets its own job added to
  `ci`'s `needs`. A job left out of `needs` does not gate anything.
- Docs-only diffs now start six browser runners that each check out, read the
  scope and stop. That costs runner minutes, not wall time.
