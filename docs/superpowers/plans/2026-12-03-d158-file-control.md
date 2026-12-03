# File control (D158) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** `FileInput` for a form field, `FileTrigger` for an action, and a `Dialog` that a cancelled file picker does not close.

**Architecture:** `FileInput` is a styled box under a transparent native input that covers it. `FileTrigger` is `Button` plus a hidden input. `Dialog` ignores a `cancel` it did not receive itself.

**Tech Stack:** React 19, CSS Modules, the TypeScript token build, vitest, Playwright.

Spec: `docs/superpowers/specs/2026-12-03-d158-file-control-design.md`.

**The code exists.** It was written to check this plan, and is one commit on the local branch `d158-prototype`, `c280e634a`. This plan takes that commit, has it reviewed, and finishes it. It repeats no code: read the commit.

What ran on the prototype: the drift check, 4,603 unit tests and `test:site` (79), `test:e2e` (765). Lint failed once, on an unused name in `file-input.ts`. After that one-line fix, lint and the 688 token tests passed. **The other gates were not rerun after it.**

## Global Constraints

- Node 24: `source ~/.nvm/nvm.sh && nvm use`.
- Never run `pnpm vr` locally. `pnpm test:e2e` is fine: it runs `@interaction` specs only.
- Nothing in the repo names the request register, an id from it, or a consumer.
- Component CSS binds `--psi-*` only. Component count is 62.
- Only new stories may add `vr` baselines. No existing baseline moves. If one does, stop and show the user.

---

### Task 1: Take the prototype and run every gate

**Files:** the 30 in `git show --stat c280e634a`.

**Produces:** `FileInput`, `FileInputProps`, `FileTrigger`, `FileTriggerProps`; `--psi-file-input-*`.

- [ ] **Step 1:** `git cherry-pick c280e634a` on `d158-file-control`.
- [ ] **Step 2:** `pnpm build && node tools/check-docs-drift.mjs && pnpm test && pnpm lint && pnpm --dir apps/site build && pnpm test:site && pnpm test:e2e`. Expected: all pass, 62 components.
- [ ] **Step 3: Prove the Dialog test.** Remove the `e.target !== e.currentTarget` line and run `pnpm vitest run packages/react/src/Dialog`. Expected: "a file input's bubbling cancel is not the dialog's (D158)" fails. Restore the line; it passes.

### Task 2: The own-controls guide names the new parts

**Files:** Modify: the own-controls guide (`grep -rl psi-control-input packages/docs apps/site/src --include='*.mdx'`).

- [ ] **Step 1:** Where it builds a file input's trigger, put this before the recipe:

  > For a file, use `FileInput` in a `Field`, or `FileTrigger` for a button that acts on the file at once. Build your own trigger as below only when neither fits.

- [ ] **Step 2:** `pnpm build && pnpm test:site`. Expected: pass.
- [ ] **Step 3:** Commit: `docs: the own-controls guide points to FileInput and FileTrigger (D158)`.

### Task 3: Independent review

The prototype's author wrote its tests, so a fresh reviewer reads the whole diff against the spec before the PR.

- [ ] **Step 1:** Dispatch a reviewer with the spec, this plan and `git diff origin/main...HEAD`. Give it no conclusions.
- [ ] **Step 2:** Fix what it finds, with a failing test first for behaviour. Re-run Task 1 Step 2.

### Task 4: PR, baselines and hand checks

- [ ] **Step 1:** Re-check that D158 is free: `git fetch && git grep -n 'D158' origin/main -- docs/superpowers`, and the open PRs. In `CLAUDE.md`, the decision range becomes D1–D158.
- [ ] **Step 2:** Push and open the PR. **Do not arm auto-merge yet:** `vr` fails until the new baselines are in.
- [ ] **Step 3:** Take CI's renders for the new stories from the `vr-baselines` artifact, look at each, and commit them.
- [ ] **Step 4:** Ask the user for the two hand checks and record them in the PR: cancel a real picker inside the `InDialog` story; try `InField` in Firefox (label read, a drop, Enter and Space).
- [ ] **Step 5:** Arm squash auto-merge and read it back with `gh pr view --json autoMergeRequest`.
