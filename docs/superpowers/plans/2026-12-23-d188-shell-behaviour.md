# D188 build plan: shell behaviour, hooks and docs

Spec: `../specs/2026-12-23-d188-shell-behaviour-design.md`. Test first in each step.

1. **Icons.** `data-psi-icon` on every icon file, before the caller's props; a test over every export.
2. **DOM hooks** in `AppShell.tsx`, and `inert` on a closed sliding sidebar once its transitions end.
3. **The width-aware default.** `useNarrow.ts` (a `matchMedia` store, wide on a server), `.narrowClosed` in the CSS, `useAppShellSidebar.ts`, the manifest's hook list, the docs page.
4. **The overlay.** `sidebarNarrow`, the scrim, `inert`, `useSidebarOverlay.ts` for focus and Escape, the link click, focus return from the scrim. `words.AppShell`.
5. **The rail.** `sidebarCollapse`, tokens `rail-*` and `scrim`, the CSS, `RailHints.tsx` over `Tooltip`'s popup, the group press.
6. **Stories** and `vr/app-shell-modes.interaction.spec.ts`; screenshots.
7. **Docs:** JSDoc, `a11y-meta.ts`, `llms.txt`, a new App frame guide with the back-button recipe, Theming, Focus, the specimen, an example, the `app-shell` pattern's intent, changeset, `CLAUDE.md` range.
8. Independent review, five gates, the pull request, baselines from CI.
