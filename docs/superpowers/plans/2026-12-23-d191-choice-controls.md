# Plan: D191, selects, choice controls and right-to-left

Spec: `docs/superpowers/specs/2026-12-23-d191-choice-controls-design.md`. Each task is test first; while building, run
only the affected files.

1. **Tokens.** `switch.ts` (`thumb-fg-checked`, `track-border-error`), `combobox.ts` (`tag-border`), `component-text.ts`
   (thumb on track), `contrast-matrix.ts` (track on both surfaces), the pair counts in `derive.ts`, `.psi-control` in
   `emit-utilities.ts`. Tests: `switch-track`, `combobox-tokens`, `emit-css`, `generate-derive` (the sweep).
2. **`Combobox`.** `valueLabels`, the disabled reset, the Tag border, the size-24 hit areas. Test: `Combobox.d191.test.tsx`.
3. **`Select`.** Both limits in `useLoadingOption.ts`; the chevron's one offset and its `:dir(rtl)` rule. Test:
   `Select.loading.test.tsx`.
4. **`Checkbox`, `Radio`, `Switch`.** The grid label, forced colours; `Switch`'s thumb, error ring and logical inset.
5. **`useGroupWiring`**, then `RadioGroup` and `SegmentedControl` with its collapsed `Select`. Tests in both files.
6. **`useTabsKeyboard`** in right-to-left; the pagers' chevrons.
7. **Stories and `vr/choice-controls.interaction.spec.ts`.** New stories: wrapped labels, right-to-left, `Switch` in
   error, fields around the two groups.
8. **Docs.** JSDoc with `Changed in 0.47.0`, `a11y-meta.ts`, both `llms.txt`, `guidance.ts`, `CLAUDE.md`'s range, the
   changeset.
9. **`Toast`'s region**, only if D190 has merged.
10. **Gates:** `pnpm build && node tools/check-docs-drift.mjs && pnpm test && pnpm lint && pnpm --dir apps/site build &&
    pnpm test:site`, then `pnpm test:e2e` for the affected specs, a code review of the whole diff, the pull request, and
    the `vr` baselines from CI.
