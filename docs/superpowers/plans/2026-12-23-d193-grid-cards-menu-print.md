# Plan: grid, cards, menu ticks and printing (D193)

Spec: `docs/superpowers/specs/2026-12-23-d193-grid-cards-menu-print-design.md`. Each step: failing test, code, passing test.

1. **`Grid`.** `src/Grid/` with component, CSS, slots, stories, unit tests. `Card` and `Panel` fill an `<li>` in it.
2. **`Stack direction`,** `Text size={24}`. Unit tests, a story each.
3. **`Card`.** Token `border-dashed`, `containerQueries.cardFeatured`, the container query, `:has()` for the lift, `edge`.
4. **`Menu`.** Two contexts, three components, the slot in `menu.module.css`, slot contracts, stories.
5. **Print rules** in `scroll-region.module.css` and `long-list.module.css`.
6. **`summary-tiles`** on `Grid`; the three examples; the site's colour-mode menu.
7. **Registries.** `index.ts`, `emit-manifest.ts`, `a11y-meta.ts`, axe cases, `pages.ts`, specimens, examples, counts, both
   `llms.txt`, the MCP overview's budget, `CLAUDE.md`'s decision range, changeset.
8. **Browser specs,** then a look at light, dark and forced colours. Independent review; fix findings.
9. **Gates:** `pnpm build`, `node tools/check-docs-drift.mjs`, `pnpm test`, `pnpm lint`, site build and `pnpm test:site`, the
   browser specs. Pull request, no auto-merge, `vr` baselines from CI.
