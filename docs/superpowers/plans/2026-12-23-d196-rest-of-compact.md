# Plan: the rest of compact mode (D196)

Spec: `docs/superpowers/specs/2026-12-23-d196-rest-of-compact-design.md`. Each step: failing test, code, passing test.

1. **Demo and "before".** Four stories in `Density.stories.tsx`, measured and photographed on the old code.
2. **Tokens.** `density.ts`: the 20 row, px literals, text styles, the new lists. New tokens in `field`, `tag`, `status-tag`,
   `combobox`, `menu`, `dialog`, `banner`, `inline-alert`, `toast`, `chart` and a new `grid`. `density.test.ts`.
3. **React.** `FieldStack`, `Grid`, `Tag`, `StatusTag`, `CloseButton`, `Dialog`, the message layout, `Toast`, `Menu`, `Combobox`.
4. **Charts.** `useChartLayout` with its probe, both axis charts, the frame's CSS, the table's row.
5. **Browser tests** in `density.interaction.spec.ts`; the old and the new Storybook compared picture by picture on this Mac.
6. **Guide** `remember-choices`, its registries, its test in the site gate, the MCP overview's budget.
7. **Words.** JSDoc notes, both `llms.txt`, `guidance.ts`, `CLAUDE.md`'s range, the changeset.
8. **Independent review;** fix findings. Merge `origin/main`. All five gates.
9. **Pull request,** no auto-merge, `vr` baselines from CI, screenshots.
