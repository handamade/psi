# D180 build plan: one announcer

Spec: `../specs/2026-12-23-d180-one-announcer-design.md`. Test first in each step.

1. **The stack tells.** `Dialog/modalStack.ts`: `subscribeModals`, called on every open and close.
2. **The regions.** `internal/announcer/useLiveRegions.tsx`: lines, 100ms, a second, replacement by source, a portal
   into `topmostOpenModal()`. `AnnouncerContext.ts` with `useVoice(announce)`, which every speaking component uses.
3. **`PsiProvider/`:** `PsiProvider.tsx`, `useAnnouncer.ts`, `words.ts`.
4. **Components:** `Combobox`, `Select`, `Textarea`, `PointTooltip` through `useVoice`; `Field` reports only; `ToastRegion`
   through `useSpokenToasts`, with the dialog fallback when there is no provider. The `<label>` warning.
5. **Charts:** `announce`, `onAnnounce` through `Plot`.
6. **Words** in each component of the spec's list. Compare the manifest's defaults before and after.
7. **Stories** (`no-vr`) and `announcer.interaction.spec.ts`.
8. **Docs:** page, example, specimen, `a11y-meta.ts`, `llms.txt`, counts (73 to 74), changeset, `CLAUDE.md` range.
9. **D182:** merge `main`, move `usePageAnnouncement` to `useVoice`, add its words.
10. Independent review, five gates, `test:e2e` for the affected specs, the pull request.
