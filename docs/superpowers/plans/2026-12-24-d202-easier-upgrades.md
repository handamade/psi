# Easier upgrades for apps (D202): plan

Spec: `docs/superpowers/specs/2026-12-24-d202-easier-upgrades-design.md`. Every step is test first.

1. **The check** (`packages/tokens`)
   - `src/theme/check.ts`: `checkThemeCss(css)`, a small scanner over rules, and the required names taken from
     `emitThemeCSS` with nothing optional. Exported from `src/theme/index.ts`.
   - `src/cli/psi-theme.ts`: `check <file.css>…`, exit codes 0, 1 and 2; real paths compared at the end of the file.
   - Tests: `__tests__/theme-check.test.ts`, and the built command through a symlink.
2. **The fallback** (`packages/tokens`)
   - `src/emit/fallbacks.ts`: the four pairs. `scripts/emit-components.ts` writes them into `components.css`.
   - `packages/docs/src/trace.ts` reads that file and must see through a fallback.
   - Tests: `__tests__/token-fallbacks.test.ts`, contrast included.
3. **One message, one live region** (`packages/react`)
   - `LineOptions.unless`, asked when the line is written; `useSpokenToasts` passes "the dialog holds the region".
   - Tests: `PsiProvider/voices.test.tsx`; a `no-vr` story and a browser test in `announcer.interaction.spec.ts`,
     run against the old code first.
4. **Hooks**: `data-psi-message-action`, `data-psi-toast-body`, `data-psi-toast-action`, with tests.
5. **Words**: the theming guide (section, description, hooks), `packages/tokens` README and `llms.txt`, the MCP's `themes`
   topic, JSDoc on `ToastRegion`, a store test for "theme out of date", the decision range in `CLAUDE.md` left to the release.
6. **`tools/verify-published.mjs`** runs `node_modules/.bin/psi-theme check` from 0.48.
7. **Changeset** with upgrade notes. All five gates: `pnpm build`, `node tools/check-docs-drift.mjs`, `pnpm test`, `pnpm lint`,
   `pnpm --dir apps/site build` with `pnpm test:site`. Independent review of the whole diff. Pull request.
