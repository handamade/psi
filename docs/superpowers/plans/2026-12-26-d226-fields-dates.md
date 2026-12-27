# D226 plan: fields and dates

Spec: `docs/superpowers/specs/2026-12-26-d226-fields-dates-design.md`. Each step test-first, one commit per step.

1. `Combobox`: a value cleared while typing, `clearOnEdit`, `onAnnounce`'s kind, `openOnPress`. Tests in `Combobox.d226.test.tsx`.
2. `Combobox`: `renderOption`. Unit tests, story `OpenDrawnOptions`, example `combobox/drawn.tsx`.
3. `internal/useRedrawOnReset.ts` in `Checkbox`, `Switch` and `Select`. Tests in `internal/formReset.d226.test.tsx`; the Forms guide.
4. `Switch`: `.bare`, as on `Checkbox`. The browser test beside the one of `Radio`.
5. Dates: `isTimeUnavailable` through `Limits` and `place`; the step in `timeText.ts`; the mark in `DateBox`. Stories and an example.
6. Docs, changeset, gates: `pnpm build && node tools/check-docs-drift.mjs && pnpm test && pnpm lint && pnpm --dir apps/site build && pnpm test:site`.
