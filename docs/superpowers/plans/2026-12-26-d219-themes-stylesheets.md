# D219: themes and stylesheets, the plan

Spec: `docs/superpowers/specs/2026-12-26-d219-themes-stylesheets-design.md`. Each step starts with a failing test.

1. **Ratios.** `shownRatio()` in `contrast-matrix.ts`; `component-text.ts` uses it.
2. **`fgAccent`.** `withAccentInk()` in `generate/on-tint.ts`, before the label inks, called from `mergeStatusInks`. Psi's built theme files compared with `main`'s.
3. **Codes.** `theme/warnings.ts`: the types, `THEME_WARNING_CODES`, one function for each text. `gamut.ts`, `direction.ts` and `chart-series.ts` give parts. `gateTheme` returns `details`, and `warnings` from it.
4. **Cures.** `theme/cure.ts`, called by `buildThemeCss` for warnings and for a `ThemeGateError`. The generator's `token({…})` writer is shared.
5. **Split tokens.** `emit/split-tokens.ts`; `emit-components.ts` writes `initial`; the gate reads a fallback and `initial`; `nav-tree.module.css` reads the older token. The two rule tests. A browser spec, and pictures before and after.
6. **Docs.** Theming (codes, cures), installation (one file), `NavTree`'s JSDoc, `llms.txt` of tokens and react, the tokens README, the changeset, D219 in `CLAUDE.md`.
7. **Gates:** `pnpm build && node tools/check-docs-drift.mjs && pnpm test && pnpm lint && pnpm --dir apps/site build && pnpm test:site`. Then an independent review.
