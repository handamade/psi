# Psi (Ψ) — agent entry point

OKLCH-based themeable design system. Code-first: Figma receives generated values, never the source of truth.

## Machine-readable trail (read in this order)

1. `llms.txt` → `packages/tokens/llms.txt` + `packages/react/llms.txt` (rules + artifact index)
2. `packages/react/dist/manifest.json` — full component/prop inventory with types and defaults (generated; run `pnpm build` if missing)
3. `packages/tokens/dist/guidance.json` — variant intent and typical use
4. `packages/tokens/dist/resolved/<theme>.json` — every semantic token with resolved values per theme
5. `@handamade/psi-mcp` — MCP server (search, get, theme, check) over manifest+guidance+resolved tokens and the docs pages' markdown; hosted at psi.kurkin.de/mcp; `init` generates consumer AGENTS.md (D43–D44, D129).

## House rules (non-negotiable)

- Sizes are px numbers (`24 | 32 | 40 | 48`), never S/M/L. Scale names are pixel-true (`psi-gap-8` = 8px).
- Variants are flat: `accent | accent-subtle | neutral | neutral-subtle | ghost | danger | danger-subtle | outline` — no primary/secondary. One accent per visual group; `danger` only for destructive actions.
- Never hardcode colors in component CSS — bind `var(--psi-*)` (the custom stylelint plugin enforces this).
- Semantic colors are OKLCH formulas, not swatch ladders. New values go in `packages/tokens/src`, never in dist (dist is generated).
- Consumers import **five** stylesheets, not four: the four token CSS files `base.css`, one theme css, `components.css`, `utilities.css` (utilities is REQUIRED — `.psi-container` + reduced-motion zeroing live there), **plus `@handamade/psi-react/styles`**, which carries the component class rules. Omitting the fifth renders every component unstyled while the build stays green. This rule previously said "all four" and cost the D62 ledger app its only improvisation. **Only `packages/react/llms.txt` had it right** — this note used to credit `packages/react/README.md` too, and that was false: the README listed three token stylesheets and never mentioned `utilities.css` until D70's eval caught it. Machine trail right, human-facing doc wrong, exactly like D68's `./styles` bug.
- Breakpoints are build-time JS constants (D31) — baked into media queries, not CSS vars.

## Workflow

- **Node 24 (`.nvmrc`) — check `node -v` before the first pnpm command.** pnpm 11.9 requires ≥22.13 and dies on Node 20 with `ERR_UNKNOWN_BUILTIN_MODULE` (it needs `node:sqlite`). `~/.zshenv` puts 24 on PATH for fresh shells, but a shell that predates that setup still has 20 first. Fix the shell with `nvm use` (reads `.nvmrc`) — do not prefix individual commands with a PATH override, which fixes one command and leaves the next to fail.
- Specs and plans live in `docs/superpowers/` (decision log **D1–D149** in the specs). Significant changes get a decision number — check the highest one in use before claiming the next, since parallel sessions have collided on numbering. **A grep alone over-reads**: it returns numbers that are merely *mentioned* or reserved forward (the D59 arc spec says later cycles "claim decision numbers from D61 onward", so `D61` greps as taken while nothing owns it). Confirm a number is actually claimed by a `## Decisions` entry in a spec, not just referenced in prose.
- **Requests are tracked in a private register kept outside this repository.** When a PR merges, register its spec's follow-up lines there, and anything else found on the way, so that a follow-up is never only a sentence in a spec. Nothing in this repo names the register, an id from it, or a consumer.
- **Verify with all five gates, not four:**

  ```bash
  pnpm build && node tools/check-docs-drift.mjs && pnpm test && pnpm lint && pnpm --dir apps/site build && pnpm test:site
  ```

  The token build is the WCAG AA contrast gate — it throws on failures. **`check-docs-drift` is the one that gets forgotten**: it is its own CI step, *not* part of `build`/`test`/`lint`, so a green local trio says nothing about it. It fails whenever a component or pattern count changes and `llms.txt`, a README or any other prose still states the old number — which is every coverage cycle. It has now bitten twice (D53, and again on #69 where three files still claimed 4 composition patterns after the catalog went to 13). **Put it in the gate list of every plan.**

  **`test:site` is the fifth, added by D76**, and it is one omission away from the same fate as `check-docs-drift`: it is its own step, not folded into `test`, so a plan that lists only the historical four gates will look complete and gate nothing on `apps/site`. It needs `apps/site/dist` to exist — run a full `pnpm build` (or `pnpm --dir apps/site build`) first, or it fails on a missing build output rather than testing anything — and it must run from the repo root, since it reads `packages/react/dist/manifest.json` and `apps/storybook/storybook-static/index.json` by relative path.

  CI's full order is `build → check-docs-drift → test → vr → test:site → lint`. Of those, only `vr` cannot be run locally (see below).
- **`pnpm vr` only passes in CI.** Baselines are `ubuntu-24.04` renders, the image `ci` is pinned to (D112); a macOS run fails all 188 stories on the `-darwin` snapshot suffix and its default update mode silently writes junk baselines. Let CI's `vr` job be the gate and hold the merge with auto-merge. Details in `apps/storybook/vr/README.md`.
- **`vr` allows 0 differing pixels (D89).** It was 48 until a contrast fix to the `Select` chevron (1.71 → 8.48) measured 7 px and passed for three days. Any visual change, however small, fails `vr` until CI's render (`test-results/**/*-actual.png` in the `vr-baselines` artifact) is committed over the baseline — so a change to a shared primitive must refresh every story it reaches, not only the ones it was written for.

## Branches and releases

- **Branch names, two cases.** Decision work → `d56-control-radius`. Anything else → `fix/`, `docs/`, `chore/`. Psi no longer tracks work in Linear: `HAN-…` references and `han-…` branch names in older commits and docs point at a retired project.
- **One branch, one PR, then delete it.** Squash-merge is the repo default, so a merged branch's commits never appear on `main` by hash — `git branch --merged` will not list them. **Before deleting, fetch, then scope the diff to the files the branch touched, against `origin/main`:**

  ```bash
  git fetch origin && git diff origin/main <branch> -- $(git diff --name-only origin/main...<branch>)
  ```

  Empty output means every file the branch touched is identical on `origin/main`, so the branch is safe to delete. **Read the output before deleting** — the check is worthless if the delete runs regardless.

  **When the scoped diff comes back non-empty, run the ancestor check before believing it:**

  ```bash
  git merge-base --is-ancestor origin/<branch> origin/main && echo ABSORBED
  ```

  `ABSORBED` is conclusive — the tip is already in `main`'s history, the branch holds nothing, delete it. **Silence is not the opposite.** Because squash-merge rewrites the commit, a normally-merged branch is *never* an ancestor: measured on the merged heads of #96, #97 and #98, all three exit non-zero. So this check stays silent for most branches you are about to delete legitimately. It is a fast yes, not a verdict — on silence, fall back to reading the scoped diff.

  This is what settles the scoped diff's **first** false positive: **non-empty purely because `main` edited the same file later.** Hit on `claude/progress-review-goals-fsnch5` (2026-08-10), whose diff showed a real `ci.yml` hunk while the branch had **zero unique commits** — `main` had added the `pnpm test:site` step after it. The tell is in the diff you already have: every line was a `-` and none was a `+`, i.e. the branch *lacks* what `main` has rather than carrying anything of its own. Same shape as the two earlier instances on `fix/absorbed-check-stale-main` and `fix/branch-absorbed-check`.

  **There is a second false-positive shape, and the all-deletions tell does not catch it: a consumed changeset reappears as a new file.** `changeset version` *deletes* the `.changeset/<name>.md` file on `main` when it cuts the release, so a fully-absorbed branch still carries that file and the scoped diff shows it as a pure addition. Measured on `origin/d78-eval-gaps-cycle` (2026-08-13): **19 insertions / 39 deletions across 6 files**, of which **17 insertions are `.changeset/eval-gaps-cycle.md` alone** — a file `main` will never have again, because 0.16.0 consumed it. Four of the six files were pure deletions (the `main`-moved-ahead shape, including `.psi-sr-only` added later by D80), and the sixth was a one-line `llms.txt` swap of the same kind. The branch was absorbed; D78's Pagination clamp and D79's utility roster are both on `main`. **Applying the all-deletions heuristic to that diff says "keep it".** So: before concluding a branch carries work, check whether the `+` lines are confined to `.changeset/` — if they are, that is the release consuming the changeset, not the branch holding anything.

  Three checks that look right and are not. `git cherry -v main <branch>`: the squashed commit's patch-id matches no individual commit, so every commit shows `+` and a fully-merged branch reads as if it still carries work (confirmed on a 13-commit branch). An **unscoped** `git diff`: non-empty whenever `main` has merely moved ahead — 1379 deletions on a fully absorbed branch. And the scoped diff against **local `main` instead of `origin/main`**: a stale local `main` reports a fully-absorbed branch as carrying work — 47606 bytes on a branch whose content was already on `origin/main`, because local `main` sat 3 commits behind. Local `main` is stale by default whenever PRs merge remotely, which is every time.
- **Arm auto-merge at PR creation, then verify it armed.** `gh pr merge <n> --auto --squash` exits 0 and prints nothing while leaving auto-merge OFF. Always read it back with `gh pr view <n> --json autoMergeRequest`; if it says null, use the `enablePullRequestAutoMerge` GraphQL mutation, which does work. This matters because the `protect-main` ruleset sets `strict_required_status_checks_policy`, so a second open PR goes stale and needs a full ~5.5-min `ci` re-run.
- **Every user-visible change carries a changeset.** `packages/*` are versioned in lockstep at one number.
- **Releases are planned as milestones (D148).** A milestone is one minor release: a target version, a theme, and the requests it delivers, set by the user in the private register. **Cut the release when the milestone's planned work has merged and `main` is green**, not after each merge; work merged meanwhile that belongs to no milestone ships with the next one. **Fast lane:** a defect that blocks a consumer is released at once. `changeset version` takes everything pending, so with a minor changeset waiting the release becomes the milestone's minor, cut early, and the milestone's unmerged requests move to the next one. **Backstop:** `pnpm release:status` lists each pending changeset with its bump, the date it was added and its age, and the version they would produce. CI runs it with `--ci` after `check-docs-drift`: a changeset waiting **10 days** is a warning annotation, and **21 days fails CI** on every PR until the release is cut. The release PR consumes the changesets, so it passes. This replaces "cut a release whenever `.changeset/` is non-empty", which was written after D53 sat merged and unpublished across three decisions and then turned every merge into a release: eleven minors in fifteen days, 0.29.0 to 0.39.0.
- **After every publish, run `pnpm verify:published`** (D75). It installs the real tarballs into a scratch project outside the workspace and checks what the workspace structurally cannot: `exports` conditions, `LICENSE` in the tarball, and that every identifier a published preset renders is actually importable. It has caught two real bugs that all five CI gates missed — D68's `./styles` TS2882 and D74's unexported `IconMoreHorizontal`, the latter shipping in two releases because this run was manual and got skipped. It takes a version argument (`node tools/verify-published.mjs 0.14.0`) so a regression can be bisected.
- **After every minor release, bring the Figma library along, or say why not** (D144; D148 made it per minor, and patch releases skip it). The library (file `MvbVttmGaFBmEqydtLJ0JN`) is built by hand through the Figma MCP, not generated, so nothing else notices when it falls behind: it sat at 0.27.0 for ten releases. Update it, then set `reflects` in `docs/figma-library.json` to the version it now matches, in the same change. If it is not worth updating this release, write why in the release PR. The release guard's warning is the reminder; this step is what to do about it.
- **After every release, prune merged worktrees** (D144). `.claude/worktrees/` regrew to nine within two days of the last cleanup. For each entry in `git worktree list` whose branch has a merged PR, run the absorbed check described under "One branch, one PR" above (scoped diff against `origin/main`, then the ancestor check, minding both false-positive shapes), **read the output**, and only then `git worktree remove <path>` and delete the branch. A worktree whose session is still running is not yours to remove, merged or not.
- Release: branch `release/psi-x.y.z` → `pnpm changeset version` → add the new version's entry at the top of `apps/site/src/content/updates.ts`, in consumer language, with the milestone's theme as its title (without it `check-docs-drift` fails the release PR, which cost 0.37.0 and 0.39.0 a CI round each) → PR → merge → `pnpm release` locally. `pnpm release` now ends in `git push --tags` (`changeset tag` creates tags but never pushes them — that gap silently stranded 0.8.1's tags after publish). Needs npm auth, and **npm 2FA means it must run in an interactive terminal**. `tools/release-guard.mjs` refuses anything but a clean, up-to-date `main`, and (D144, D148) refuses a minor or major release when a minor release has been tagged since the newest run in `tools/generation-eval/runs/`, so every milestone gets one run: log a run (dispatch `PROMPT.md`, score with `RUBRIC.md`, write `runs/<date>.md`) before releasing. A patch release is never refused. A release tagged the same day as a run counts as covered. It also **warns**, never refuses, when `docs/figma-library.json` is more than one minor behind the version being released.
- **The publish step is `tools/publish.mjs`, not `pnpm -r publish`.** The npm account confirms 2FA in the browser: there is no 6-digit code. pnpm 11.9 only handles a typed code and fails the request as **`E404 Not Found - PUT …/@handamade%2fpsi-tokens`**, which reads like an expired login. That cost 0.30.0 three reruns and a fresh `npm login` that changed nothing. The script packs each public package with `pnpm pack`, which rewrites `workspace:*`, and refuses a tarball that still carries `workspace:` or `catalog:`. It then runs `npm publish <tarball>` in dependency order (tokens, react, mcp). **Each publish prints an `npmjs.com/auth/cli/…` link and waits. Approve it in the browser before anything else happens.** Typing the next command while one waits loses the approval. A rerun skips any version already on the registry, so a release that stopped halfway picks up where it left off. E404 *with* `npm whoami` failing is still an expired login: `npm login` and rerun.

## gstack (recommended)

This project uses [gstack](https://github.com/garrytan/gstack) for AI-assisted workflows.
Install it for the best experience:

```bash
git clone --depth 1 https://github.com/garrytan/gstack.git ~/.claude/skills/gstack
cd ~/.claude/skills/gstack && ./setup --team
```

Skills like /qa, /ship, /review, /investigate, and /browse become available after install.
Use /browse for all web browsing. Use ~/.claude/skills/gstack/... for gstack file paths.
