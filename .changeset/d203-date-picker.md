---
"@handamade/psi-react": minor
"@handamade/psi-tokens": minor
"@handamade/psi-mcp": minor
---

Dates (D203).

```tsx
<Field label="Trade date">
  <DatePicker value={date} onValueChange={setDate} min="2026-12-01" />
</Field>
```

- `DatePicker`: a field that can be typed into, with a calendar beside it. A value is a plain `YYYY-MM-DD`. It reads the locale's own order, keeps text it cannot read and says so, and never guesses or moves a date.
- `DateRangePicker`: a first and a last day in one box, with one calendar that shows the days between.
- `Calendar`: the month alone, always on the page.
- All three take `min`, `max`, `isDateUnavailable` for days that cannot be chosen, and `marks` for a day the app worked out, such as a settlement date.
- `PsiProvider`: `formats.dates` sets the `format` and the `firstDayOfWeek` for the whole app, and `words` has the pickers' words.
- `IconCalendar`.
- `Input type="date"` is still enough when any day will do, in the browser's own language.

**Upgrade notes:** none
