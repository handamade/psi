# Combobox status lines and onAnnounce (D159) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The loading line shows only while no option does, an empty list gets its own line, and a caller with its own announcer gets each spoken line.

**Architecture:** One status is computed per render from `open`, `loading`, the visible count and the typed text. The popup line, the description, the live region and `onAnnounce` all read it. `onAnnounce` runs in an effect keyed on the kind and the count.

**Tech Stack:** React 19, vitest, Playwright.

Spec: `docs/superpowers/specs/2026-12-03-d159-combobox-status-design.md`.

**The code exists.** It was written to check this plan, and is one commit on the local branch `d159-prototype`, `ee39f242c`. This plan repeats no code: read the commit.

What ran on the prototype: the Combobox and a11y unit tests, eslint on `packages/react/src`, and a type check of the package before the last docs edits. **Not run:** the build, the drift check, the full unit run, the site gate and every browser test, the changed Combobox one included.

## Global Constraints

- Node 24: `source ~/.nvm/nvm.sh && nvm use`.
- Build it after D158 has merged: both edit `llms.txt`, `a11y-meta.ts` and the decision range.
- Never run `pnpm vr` locally. `pnpm test:e2e` is fine, on a free port 6208.
- Nothing in the repo names the request register, an id from it, or a consumer.
- Only `components-combobox--open-loading` may change its baselines, and only `open-loading-with-options` and `open-no-options` may add some. If another moves, stop and show the user.

---

### Task 1: Take the prototype and run every gate

**Produces:** `noOptionsMessage?: ReactNode`, `onAnnounce?: (message: ReactNode) => void`.

- [ ] **Step 1:** `git fetch && git rebase origin/main`, then `git cherry-pick ee39f242c`. Resolve `llms.txt` and `a11y-meta.ts` by keeping both sides.
- [ ] **Step 2:** `pnpm build && node tools/check-docs-drift.mjs && pnpm test && pnpm lint && pnpm --dir apps/site build && pnpm test:site && pnpm test:e2e`. Expected: all pass.
- [ ] **Step 3:** Commit the regenerated `packages/react/docs/Combobox.md`. It must list both props and both `Changed in 0.43.0` notes.
- [ ] **Step 4: Prove the tests.** Set `showStatus = loading || empty`: the first D159 test fails. Add `announcement` to the effect's dependencies and drop the `lastSpoken` guard: the "not a new line" test fails. Restore both.

### Task 2: Independent review

The prototype's author wrote its tests.

- [ ] **Step 1:** Give a fresh reviewer the spec, this plan and `git diff origin/main...HEAD`, and no conclusions.
- [ ] **Step 2:** Fix what it finds, with a failing test first for behaviour. Re-run Task 1 Step 2.

### Task 3: PR and baselines

- [ ] **Step 1:** Re-check that D159 is free on `origin/main` and in open PRs. In `CLAUDE.md`, the decision range becomes D1–D159.
- [ ] **Step 2:** Push and open the PR. Do not arm auto-merge yet.
- [ ] **Step 3:** Take CI's renders from the `vr-baselines` artifact, look at each, and commit the ones named under Global Constraints.
- [ ] **Step 4:** Arm squash auto-merge and read it back with `gh pr view --json autoMergeRequest`.
