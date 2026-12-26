# Plan: Prices and trading buttons (D223)

Spec: `docs/superpowers/specs/2026-12-26-d223-prices-trading-buttons-design.md`.

Each step is test first; run only the files it touches.

1. **Tokens.** The gate's new pair fields and pairs, `button-buy-*`,
   `button-sell-*`, `button-caption-*`, `price-*`, compact density, guidance.
2. **Price.** Splitting (a pure function), then the part, its words, its CSS.
3. **Button.** `caption`, `buy`, `sell`, a Price that is not cut.
4. **Card.** `selectedMark`.
5. **Wiring.** `index.ts`, a11y-meta, manifest list, pages, axe test, counts.
6. **Stories and browser tests**: a price's width while it changes, the raised
   digit, a tile's price in a narrow button, busy, forced colours, right to left,
   compact, text contrast in every state and theme, a card without its mark.
7. **Docs.** Page, examples, specimens, guides, `llms.txt`, changeset.
8. **The five gates**, and `pnpm test:e2e`:

   ```bash
   pnpm build && node tools/check-docs-drift.mjs && pnpm test && pnpm lint && pnpm --dir apps/site build && pnpm test:site
   ```

9. Independent review, fixes, recheck D223, pull request without auto-merge,
   `vr` baselines from CI's render.
