# DescriptionList term column (D160) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** An inline `DescriptionList` lays every value at one edge, with a term column of at most half the list.

**Architecture:** The inline `<dl>` becomes a two-column grid and each direct item a subgrid of it. An item inside a wrapper keeps its own grid. The cap is a component token.

**Tech Stack:** CSS Modules, the TypeScript token build, vitest, Playwright.

Spec: `docs/superpowers/specs/2026-12-03-d160-description-list-columns-design.md`.

**The code exists.** It was written to check this plan, and is one commit on the local branch `d160-prototype`, `c6c77018f`. This plan repeats no code: read the commit.

What ran on the prototype: the build, the drift check, the token, `DescriptionList` and a11y unit tests, lint, and the four `description-list` browser tests. **Not run:** the full unit run, the other browser tests and the site gate.

**One trap, already fixed and worth keeping.** In the CSS the subgrid rule for a direct item (`.list[data-layout="inline"] > .item`) must come *after* the fallback rule for any item (`.list[data-layout="inline"] .item`). They have the same specificity, so whichever comes later wins. In the wrong order every item kept its own grid and the browser tests failed. A comment in the CSS says so.

## Global Constraints

- Node 24: `source ~/.nvm/nvm.sh && nvm use`.
- D158 and D159 also edit `llms.txt` and the decision range. Rebase on `origin/main` first, and keep both sides in a conflict.
- Never run `pnpm vr` locally. `pnpm test:e2e` is fine, on a free port 6208.
- Nothing in the repo names the request register, an id from it, or a consumer.
- Baselines may change only for stories that show an inline `DescriptionList`. The spec names the ones expected. If another moves, stop and show the user.

---

### Task 1: Take the prototype and run every gate

**Produces:** `--psi-description-list-term-max-width` (`50%`).

- [ ] **Step 1:** `git fetch && git rebase origin/main`, then `git cherry-pick c6c77018f`.
- [ ] **Step 2:** `pnpm build && node tools/check-docs-drift.mjs && pnpm test && pnpm lint && pnpm --dir apps/site build && pnpm test:site && pnpm test:e2e`. Expected: all pass.
- [ ] **Step 3:** Add one line to `packages/tokens/llms.txt` where it lists component token families, if it has such a list: the new token, its default and that it caps an inline list's term column. Run `node tools/check-docs-drift.mjs`.
- [ ] **Step 4: Prove the tests.** Swap the two inline item rules in `description-list.module.css`: the first three `description-list` browser tests fail. Restore the order.

### Task 2: Independent review

- [ ] **Step 1:** Give a fresh reviewer the spec, this plan and `git diff origin/main...HEAD`, and no conclusions.
- [ ] **Step 2:** Fix what it finds, with a failing test first for behaviour. Re-run Task 1 Step 2.

### Task 3: PR and baselines

- [ ] **Step 1:** Re-check that D160 is free on `origin/main` and in open PRs. In `CLAUDE.md`, the decision range becomes D1–D160.
- [ ] **Step 2:** Push and open the PR. Do not arm auto-merge yet.
- [ ] **Step 3:** Take CI's renders from the `vr-baselines` artifact. Look at each: the values must line up, and nothing else may differ. Commit them.
- [ ] **Step 4:** Arm squash auto-merge and read it back with `gh pr view --json autoMergeRequest`.
