# D178 plan: NumberInput

Spec: `docs/superpowers/specs/2026-12-22-d178-number-input-design.md`.
Test first in every task: write the test, see it fail for the stated reason, then
the code.

1. **Decimals.** `packages/react/src/NumberInput/decimal.ts` and its test: parse a
   string or number (exponents too), canonical text, compare, add.
2. **Notation.** `notation.ts` and its test: the locale's marks from `Intl`, write
   with or without grouping, read, refuse.
3. **Tokens.** `packages/tokens/src/components/number-input.ts`, registry with
   `withDefaultSize`; `density.test.ts` and `field-border.test.ts` rows.
4. **Component.** `NumberInput.tsx`, `number-input.module.css`; the box in
   Toolbar's two width rules; exports.
5. **Stories and Chromium spec.** `NumberInput.stories.tsx`,
   `apps/storybook/vr/number-input.interaction.spec.ts`.
6. **Docs.** `a11y-meta.ts`, `emit-manifest.ts`, `pages.ts`, example, specimen,
   guidance, `llms.txt` files, READMEs' counts, changeset, `CLAUDE.md`'s
   decision line.
7. **Independent review** of the whole diff, fixes.
8. **Gates:** `pnpm build && node tools/check-docs-drift.mjs && pnpm test &&
   pnpm lint && pnpm --dir apps/site build && pnpm test:site`, `pnpm test:e2e`.
   Then the pull request, and `vr` baselines from CI's render. Auto-merge is not
   armed: the owner sees a new visible component first.
