# D175 plan: fields and text contrast

Spec: `docs/superpowers/specs/2026-12-22-d175-fields-text-contrast-design.md`.
Test first in every task: write the test, see it fail for the stated reason, then
the code.

1. **`checkContrast` blend.** `packages/tokens/__tests__/contrast.test.ts`: a
   translucent text on a tint equals `compositeHex` onto the composited tint.
   Fix in `src/contrast-matrix.ts`.
2. **Focus ring pairs.** `focus-border.test.ts` expects six pairs per theme. Add
   four to `nonTextPairs`; update the counts in `generate/derive.ts`'s comment.
3. **Component text gate.** `component-text.test.ts`: resolution, the three
   surface rules, exemptions, literals, overrides, every theme passes, the
   derived-theme sweep passes. New `src/component-text.ts`; call it in
   `theme/gate.ts`. Seen red on `field-message-fg` before task 4.
4. **Colours.** `field.ts`, `input.ts`, `textarea.ts`, `select.ts`,
   `combobox.ts`; their token tests.
5. **`useFieldWiring`.** `error`, order of `aria-invalid`, unique ids. Then the
   five controls, `Combobox` onto the hook.
6. **Field.** Error region; `.psi-sr-only`, subgrid and `toolbar` width rules;
   `data-psi-field-stack` on `FieldStack`. `Select` drops `inlineSize: 1`.
7. **Toolbar.** `.psi-control` in both selectors.
8. **Textarea.** `useFormReset` out of `FileInput`; `counterLabel`; `softLimit`.
9. **Chromium specs** (`apps/storybook/vr/*.interaction.spec.ts`): the empty
   region is in the accessibility tree and takes no gap; a wrapped Field's 480
   step shrinks; `controlWidth="toolbar"` is 200px; `.psi-control` in a Toolbar.
10. **Docs.** JSDoc with `Changed in 0.46.0`, `packages/*/llms.txt`, guides,
    token page, `CLAUDE.md` decision line, changeset, stories.
11. **Gates:** `pnpm build && node tools/check-docs-drift.mjs && pnpm test &&
    pnpm lint && pnpm --dir apps/site build && pnpm test:site`, `pnpm test:e2e`.
    Then the pull request, and `vr` baselines from CI's render. Auto-merge is
    not armed: this changes how every form looks, and it waits for a look.
