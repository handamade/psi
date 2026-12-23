# Plan: contrast and forced-colour faults (D197)

Spec: `docs/superpowers/specs/2026-12-23-d197-contrast-forced-colours-design.md`. Each step starts with its failing test.

1. **Tokens and gate.** `themes/light.ts`, `dark.ts` and `acme.ts` (`fgAccentOnTint`, `fillTintNeutral`, `fgSecondary` at 72%),
   `contrast-matrix.ts` (pairs, tint separation), `component-text.ts` (danger item on hover), `components/tag.ts`,
   `status-tag.ts`, `menu.ts`. Tests: `on-tint-labels`, `component-text`, `status-tag-tokens`, `menu-tokens`.
2. **Generator.** `generate/on-tint.ts` solves the accent ink, the secondary text and the neutral tint; `theme/gate.ts` warns
   where a consumer's own colour misses. Tests: `on-tint-solve`, `generate-derive`. A sweep of random themes, old gate against new.
3. **Forced colours.** `tabs.module.css`, `select.module.css`, `combobox.module.css`. Test: `forced-colours.interaction.spec.ts`.
4. **Storybook.** Eight captions; an accent tag in the `StatusTag` table story; a story with a `Field` in an `InlineAlert`. Test:
   `token-pages.interaction.spec.ts`.
5. **Docs.** JSDoc notes, `llms.txt`, `CLAUDE.md`'s decision range, a changeset.
6. The five gates:

   ```bash
   pnpm build && node tools/check-docs-drift.mjs && pnpm test && pnpm lint && pnpm --dir apps/site build && pnpm test:site
   ```

7. Independent review, fixes, recheck D197, pull request, baselines from CI.
