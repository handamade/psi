---
"@handamade/psi-react": patch
---

More states can be told apart in forced colours, such as a Windows contrast theme.

- **What is disabled is grey, and only grey.** A `Tab`, a `Segment` and a `Combobox` option looked like ones that work. `Checkbox`, `Radio`, `Switch`, `FileInput`, `NumberInput`, `Combobox` and an `Input` with a prefix, a suffix or a button were faded, in whole or in part, and not grey. `Button`, `IconButton`, `Chip`, `Input`, `Textarea` and `CardAction` were grey and faded as well, under 3:1.
- **The current page of a `Pagination` and the `Combobox` option the arrow keys are on have a mark.** They had none.
- **A `Skeleton` can be seen.** It drew nothing.

**Upgrade notes:**

- `Tab`, `Segment`, `Combobox` option: in forced colours a disabled one has the system's `GrayText`. In a `Tab` and a `Segment` so has everything in it, whatever colour the app gave it. A selected `Segment` that is disabled has a `GrayText` fill.
- `Button`, `IconButton`, `Chip`, `CardAction`, `Input`, `Textarea`, `NumberInput`, `FileInput`, `DatePicker`, `DateRangePicker`, `Combobox`, `Checkbox`, `Radio`, `Switch`: in forced colours a disabled one is `GrayText` at full strength. It was at 0.4, or 0.7 with focus.
- `Pagination`: in forced colours the current page has the system's `Highlight` and `HighlightText`, while the next page loads as well.
- `Combobox`: in forced colours the option the arrow keys or the pointer are on has `Highlight` and `HighlightText`. A disabled one has a `GrayText` fill.
- `Skeleton`: in forced colours its bars and its block are filled with `GrayText`. Their size is the same.
