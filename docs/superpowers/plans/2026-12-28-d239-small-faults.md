# D239 plan: small faults left from 0.50.0

Spec: `docs/superpowers/specs/2026-12-28-d239-small-faults-design.md`. Each step: a failing test, the change, the affected tests.

1. **`Tabs`** (its own commit): the tab stop, `--psi-tabs-gap`.
2. **Theme gate**: `FRAME_PAIRS` in `component-text.ts`, the warning in `theme/gate.ts`, `app-frame-tokens.test.ts` and `theme-warnings.test.ts`, `packages/tokens/llms.txt`.
3. **`useGridKeys`**: `tile`, the guide `arrow-keys.mdx`, the example, `llms.txt`, a story for the browser test.
4. **`CandlestickChart`** `labels`; `x` in the tables of `LineChart` and `BarChart`.
5. **`Table`**: `lastColumnFills`, the colour that can fade, the density widths. Unit tests, and a browser test that measures widths and a fade.
6. **`Price`** `pipColor`, `--psi-price-pip-fg` and the two sides' tokens; the pairs in the token tests.
7. **`NavBar`**, **`Skeleton`**, **`AppShell`**, the `app-shell` preset, `IconBanknote`.
8. **`Button`**, if its files are free by then.
9. Pictures before and after. The changeset with its upgrade notes. Counts in the READMEs and `llms.txt`.
10. **Gates:** `pnpm build && node tools/check-docs-drift.mjs && pnpm test && pnpm lint && pnpm --dir apps/site build && pnpm test:site`, the browser specs of the
    changed parts, an independent review of the whole diff, the pull request, the `vr` baselines from CI's render.

**Afterwards, on `fix/clear-button-grounds`** (section 9 of the spec): `emit/clear-button.ts` and its unit test with the measured contrasts; the browser test
`clear-button.interaction.spec.ts`; the theming guide and `packages/tokens/llms.txt`; a changeset; the same gates and review.
