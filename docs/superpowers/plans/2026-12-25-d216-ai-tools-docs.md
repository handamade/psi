# D216 plan: AI tools and docs

Spec: `docs/superpowers/specs/2026-12-25-d216-ai-tools-docs-design.md`. Each step starts with a test that fails.

1. **`check`.** Siblings after imports and prose between elements (`check/parse.ts`); `unknown-column` (`check/data.ts`, `check/rules.ts`).
2. **Slot counts.** `scripts/cardinality.ts`, read by `slots.ts` and `patterns.ts`; the MCP reads the same form. `Split` is `2..2`.
3. **`search` and `get`.** One row for each kind; tokens by CSS name; pages for other custom properties. The envelope script.
4. **Icons in slots.** The validator, the schema, and tests of the rendered preset.
5. **Patterns.** `app-shell`, `empty-state`, `row-actions`.
6. **Docs.** `PageHeading` (JSDoc, example, `a11y-meta.ts`, `llms.txt`), the two `Grid` examples, the AI guide, the tools' descriptions.
7. **Pictures** before and after of the pattern and the three examples.
8. **Gates:** `pnpm build && node tools/check-docs-drift.mjs && pnpm test && pnpm lint && pnpm --dir apps/site build && pnpm test:site`.
   An independent review of the whole diff. The pull request; the `vr` baselines of the changed patterns from CI's render.
