# D177 plan

Spec: `docs/superpowers/specs/2026-12-22-d177-dialog-closing-focus-design.md`.
Each step: failing test, change, green, commit.

1. **`modalStack.ts`, `internal/afterNextFrame.ts`**: entries carry
   `focusInitial` and `hide`; own-close records; nested re-open. Wire `Dialog`.
2. **Escape and backdrop** in `Dialog.tsx`.
3. **`useFocusRescue.ts`**: reason `"rescue"`, the wait, topmost only, the
   `focusout` fix, the pending flag read by `closeAndReport`; function
   `initialFocus`.
4. **`dismissLabel`** on `Dialog` and `Banner`; `border-box` on `.dialog` and
   the `Checkbox` box.
5. **Harness story and Chromium spec.**
6. **Pattern format** (`refs`, `optional`, `when`): `pattern-bindings.ts`,
   `patterns.ts`, `emit-patterns.ts`, schema, story emitter, docs and MCP
   pattern page. Then `reveal-once` and `destructive-confirm`.
7. **Docs**: JSDoc with `Changed in 0.46.0`, Focus guide, `a11y-meta.ts`,
   `llms.txt`, a form example, counts, changeset.
8. **Gates**: build, `check-docs-drift`, test, lint, site build, `test:site`.
9. Independent review, fixes, D-number check, PR, CI baselines, auto-merge.
