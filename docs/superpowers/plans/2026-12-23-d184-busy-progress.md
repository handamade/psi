# Plan: busy buttons and Spinner (D184)

Spec: `docs/superpowers/specs/2026-12-23-d184-busy-progress-design.md`. Each step: failing test, code, passing test.

1. **Loader.** `src/Spinner/Loader.tsx` (not exported): `IconLoader` with the turn and the shading from
   `spinner.module.css`. Tokens: none; colour is `currentColor`.
2. **The word.** `busy` in `PsiWords`, `useBusyWord()`; tests in `words.test.tsx`.
3. **`Button busy`.** Block the press as for `aria-disabled`, render the loader first, describe the button. CSS for the four
   width cases. Unit tests, then `button-busy.interaction.spec.ts` for focus, double press, submit and width.
4. **`IconButton busy`.** The same, with the loader in place of the icon and at its size.
5. **`Spinner`.** Component, `useVoice`, own region with the 100ms wait and the one-second stay. Unit tests, then
   `spinner.interaction.spec.ts`.
6. **Registries.** `index.ts`, `emit-manifest.ts`, `a11y-meta.ts`, axe cases, `pages.ts`, specimen, examples, stories, counts
   in the READMEs and `llms.txt`, motion guidance (Skeleton is no longer the only one), changeset.
7. **Look** at light, dark, compact density and forced colours. Independent review; fix findings.
8. **Gates:** `pnpm build`, `node tools/check-docs-drift.mjs`, `pnpm test`, `pnpm lint`, site build and `pnpm test:site`, the new
   browser specs. Pull request, no auto-merge, `vr` baselines from CI.
