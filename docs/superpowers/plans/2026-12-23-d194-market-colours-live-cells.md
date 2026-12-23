# D194 build plan: market colours, live cells and table faults

Spec: `../specs/2026-12-23-d194-market-colours-live-cells-design.md`. Test first in each step.

1. **`psi-tokens/src/direction.ts`:** the presets, the pairs, the check. Twelve semantic tokens in `light.ts` and
   `dark.ts`; `mergeCustomerTheme` solves a custom theme's; `gateTheme` runs the check, fatal for shipped themes.
2. **Emit:** each theme's CSS declares the presets' sources, `base.css` picks one, `components.css` declares again what
   depends on them. Resolved JSON lists the presets. `chart-up` and `chart-down` point to the new marks.
3. **Table tokens:** text, flash, bar, wrapped padding.
4. **Faults:** ids of a nested table, header edge, wrapped padding with row heights measured first, `wrap`.
5. **`tone`, `bar`, `flash`:** CSS, then `flash.ts` (one timer, view check), then the props.
6. **Browser tests** in `table-live.interaction.spec.ts`, with stories.
7. **Measure** the flash at 30 and 1,000 rows, with and without the view check; repeat each run.
8. **Docs:** Live data and Theming guides, the Color page, guidance, table example, `llms.txt`, MCP, changeset, `CLAUDE.md`'s range.
9. Independent review, `origin/main` merged, the five gates, the pull request, CI's baselines, pictures.
