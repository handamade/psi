# Plan: Dates and times (D210)

Spec: `docs/superpowers/specs/2026-12-25-d210-dates-and-times-design.md`. Each step is test first.

1. **Text.** `DatePicker/timeText.ts` (pattern, placeholder, write, read) and `DatePicker/fieldForm.ts` (a date, or a date
   and a time: fit, write, read, limits). Round trip in some fifty locales.
2. **`useDateEntry`** takes a form in place of locale and format, sees a `value` changed from outside, and leaves the keys
   of an input method alone (`internal/isComposing.ts`).
3. **`DatePicker`**: `time`, `fallbackTime`, `TimePanel`, widths. Then **`DateRangePicker`**: `fallbackTimes`, two lines.
4. **`presets`**: `DateBox`, one live region, Toolbar and Field widths.
5. **Reasons**: `isDateUnavailable`, `MonthView`.
6. **`NumberInput`**: a changed `value`, 229, `prefix`.
7. **React Hook Form** as a development dependency, and the three calls tested on the three parts.
8. **Docs.** JSDoc, three pages, examples, stories, forms, numbers and focus guides, `llms.txt`, guidance, words, a11y
   notes, changeset. Browser tests for widths, focus, phone, forced colours.
9. **The five gates**, an independent review, fixes, D210 rechecked, pull request without auto-merge:

   ```bash
   pnpm build && node tools/check-docs-drift.mjs && pnpm test && pnpm lint && pnpm --dir apps/site build && pnpm test:site
   ```

10. `vr` baselines from CI's render.
