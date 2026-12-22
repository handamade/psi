# D182 build plan: tabs, pager, copying and page headings

Spec: `../specs/2026-12-22-d182-tabs-pager-headings-design.md`. Test first in each step.

1. **`internal/useMergedRef.ts`**, then the sixteen call sites, one small edit each.
2. **Tabs handle.** `handleRef` on `Tabs`, `TabsHandle` exported.
3. **Tabs orientation.** `data-orientation` on the list, tab and bar; the stylesheet's selectors.
4. **Tabs scroll.** `tabs.module.css`; `useTabListScroll.ts` in `TabList`; stories; `vr/tabs-overflow.interaction.spec.ts`.
5. **Pager.** `internal/usePageAnnouncement.ts`; `Pagination`, `CursorPagination`.
6. **CopyButton.** `ref`, `aria-label`, the warning. Patterns `copyable-id`, `copyable-cell`; the counts in prose.
7. **PageHeading.** `actions`, two tokens, stories.
8. **Docs.** JSDoc, `a11y-meta.ts`, `llms.txt`, changeset, the decision range in `CLAUDE.md`.
9. **Gates**, screenshots, an independent review, the pull request, `vr` baselines from CI.
