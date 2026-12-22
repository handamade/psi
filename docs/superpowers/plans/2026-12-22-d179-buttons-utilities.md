# D179 build plan: buttons and shared utilities

Spec: `../specs/2026-12-22-d179-buttons-utilities-design.md`. Test first in each step.

1. **`aria-disabled`.** `packages/react/src/internal/blockedPress.ts` (`isAriaDisabled`, `blockPress`);
   `Button.tsx`, `IconButton.tsx`. Split `.disabled` (look) from `.inert` (`pointer-events: none`, href only).
   Tests in both component test files. JSDoc: `type`, `aria-disabled`, the transition override.
2. **Tokens.** `components/popup.ts` gains six keys; `menu.ts` and `combobox.ts` alias them; the two CSS modules
   read the padding tokens. Compare resolved values before and after.
3. **Utilities.** `emit-utilities.ts`: `.psi-focus-ring`, `.psi-focus-ring-inset`, `.psi-popup`, the forced-colours
   rule, three roster entries. `emit-css.test.ts`.
4. **Menu's name.** `Menu.tsx`, `a11y-meta.ts`; MCP check test.
5. **Combobox's forced-colours rule.**
6. **Stories and browser specs.** Button and IconButton `AriaDisabled`; Foundations `Utilities`.
7. **Docs.** Guide `own-controls.mdx`; both `llms.txt`; `guidance.ts`; Menu example; changeset; `CLAUDE.md` range.
8. **Gates:** `pnpm build && node tools/check-docs-drift.mjs && pnpm test && pnpm lint && pnpm --dir apps/site build
   && pnpm test:site`, then `test:e2e` for the affected specs, an independent review, the pull request.
