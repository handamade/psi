# Date picker (D203)

Date: 2026-12-24. Status: **Implemented** on branch `claude/d203-date-picker-d29421`.

Three new parts: `DatePicker`, a field with a calendar beside it; `DateRangePicker`, the same for a first and a last
day; and `Calendar`, the month grid alone. The owner approved the scope; the defaults below are this spec's.

D203 was checked free on `main` and every remote branch at spec time.

## What was there

- `Input type="date"` is the browser's own field. It cannot switch single days off, so a reader learns that a Saturday
  does not count after picking it. It follows the browser's language, not the app's `locale`. It has no place for a
  date the app worked out, and a half-typed date reads as empty.
- `Popover` (D198) left `usePopoverPanel` for this: the panel without its trigger. `Input` (D199) has the box with
  buttons, and `useFocusRelay` and `useFormReset`.

## Decisions

### D203: a date is a plain `YYYY-MM-DD` string; a typed one is read by the locale's order and never guessed; the calendar is a real grid in which every day on show can be reached

#### 1. Values

- `"2026-12-31"`, or `null` for none. A range is `{ start, end }`, each of them that. Never a `Date`: one made in
  Berlin is a day earlier in New York. All arithmetic is on the calendar, in UTC, and no result leaves as an instant.
- The Gregorian calendar in every locale, the browser's own field does the same. Its names and digits are the locale's.
- `today` is the reader's own day, or the day in `PsiProvider formats.timeZone` when it is set. A `today` prop
  replaces it, for a test, a server render, or an app whose business day differs.

#### 2. Shape

| Prop | Parts | Meaning |
|---|---|---|
| `value`, `defaultValue`, `onValueChange` | all | Controlled or not. The pickers' callback also gets the problem, as `NumberInput`'s does |
| `min`, `max` | all | The first and last day accepted |
| `isDateUnavailable(date, weekday)` | all | Switches single days off. `weekday` is 0 for Sunday to 6, so an app parses no date to say "no weekends". Business-day rules stay in the app |
| `marks` | all | `[{ date, label }]`: days the app worked out, such as a settlement date |
| `locale`, `firstDayOfWeek`, `today` | all | See 1 and 3 |
| `format` | pickers | The typed form, `"dd/MM/yyyy"`, in place of the locale's |
| `clearable`, `size`, `error`, `showProblem`, `onProblemChange`, `problemMessage` | pickers | As on `Input` and `NumberInput` |
| `name`; `startName`, `endName` | pickers | Submit the plain date through a hidden input |

- `DatePicker`: `ref` and native attributes go to the `<input>`, `className` and `style` to the box.
  `DateRangePicker` and `Calendar`: all go to the root.
- `PsiProvider formats.dates` sets `format` and `firstDayOfWeek` once. `words` has the fixed words.

#### 3. The locale

- Order, separators, digits and month and day names come from `Intl`, which also has the words for day, month and
  year: the placeholder is `DD/MM/YYYY`, `TT.MM.JJJJ` or `年/月/日` with no table of ours.
- The first day of the week is `Intl.Locale`'s week info. A browser without it (Firefox) falls back to a table of the
  regions that do not start on Monday, tested against `Intl`.
- To override: `locale` for the names and digits, `format`, `firstDayOfWeek`.

#### 4. Typing

- Read: the locale's order with any of `. , / -` or spaces between; eight digits in that order; `2026-12-31` always,
  since a four-digit year first can mean nothing else. Any digits of the locale, Arabic, Persian or full width.
- **Not guessed.** A year at the end where the locale has it first, and a day that does not exist (`31/02`), are
  `unreadable`: the text stays as typed.
- **A two-digit year** counts once the field is left or Enter is pressed, so `3/4/20` on the way to `2026` is reported
  as nothing. It means 80 years back to 19 ahead; if that is outside `min` or `max` and the other century is not, the
  other. The field then shows all four digits.
- Nothing is clamped. Problems: `unreadable`, `too-early`, `too-late`, `unavailable`, and `reversed` for a range whose
  end is before its start. They show as `NumberInput`'s do: once the field is left, until solved.
- A phone shows its number keys with the separators (`inputMode="decimal"`).
- `clearable` is one button that empties the box, the range's both ends, and no tab stop, as on `Input`.
- `reversed` marks the end, whichever of the two was typed last.
- Every form that is written can be read back. Kyrgyz, which `Intl` writes year-day-month, gets year-month-day, and a
  `format` in that order, with the year in the middle or with a separator the field does not read is refused in
  development and the locale's form used.
- Alt+Down in the field opens the calendar, as on a native `<select>`, or goes to it when it is open.

#### 5. The calendar

- `role="grid"` with rows, column headers, and one button a day that is the `gridcell`: a real button, which a finger
  or voice control can press, that carries `aria-selected`, `aria-disabled` and `aria-current="date"` itself.
- One day is the tab stop. Arrows by a day and a week (Left and Right follow the text direction), Home and End to the
  ends of the week, Page Up and Down by a month, with Shift by a year. Enter or Space chooses.
- **Everything on show can be reached.** A switched-off day takes focus, has `aria-disabled`, and does nothing when
  pressed. Days before `min` or after `max` in the same month too. Months wholly outside are not shown.
- A day's name is its full date, then its mark's words, or whether it is the first or last of the range.
- Six rows of room, always, so the month buttons do not move under the pointer. No days of the neighbouring months.
- **Marks:** a dot under the day, and a line below the days with the words and the date, which also shows while another
  month is open. That line is "a place for a date the app worked out". Meant for one or two.
- The month that opens: the value's, else today's, moved into `min` and `max`. A `min` after `max` shows `min`'s month
  with every day off. A page rendered earlier is drawn anew for the reader's own day.
- A mark without a real date is left out, as a value, `min` or `max` that is none is.

#### 6. The pickers

- `usePopoverPanel` with the box as anchor. Focus goes to the chosen day, else today; choosing one closes the panel and
  focus returns to the calendar button, whose description is the chosen date in full, so it is heard. The calendar is
  rendered at the first opening and kept.
- The field stays usable while the panel is open, and the calendar follows what is typed.
- `readOnly` shows a value the reader cannot change and turns the button off.
- **Range:** two text fields and one button in one box, a `group` that takes a Field's label and message as
  `RadioGroup` does. The first press in the calendar is one end, the second the other, in either order. Nothing is
  reported before the second, and closing in between keeps the old range. The days between are shown while the
  second is chosen. With only one end typed, one press completes it.
- Switched-off days may lie inside a range; only its ends must be available.

#### 7. Look

`Calendar` has component tokens, `--psi-calendar-*`: 32px days, 24 high and 28 wide in compact density. The chosen day is the solid
accent, the days between its tint, both pairs the contrast gate holds. Today has a border, a switched-off day a line
through it, so none relies on colour. The pickers' box is `Input`'s own, styles and tokens, so a theme that changes one
changes both. The dash of a range is midway between the two dates: the start is as
wide as its text, and the dash centred in the rest of a room that holds the placeholder, a full date and `2026-12-31`,
so the end stays put while the start is typed. In a `Toolbar` a `DatePicker` has the toolbar's control width and a range half as much again. A Field's
`controlWidth` sizes the box and not the panel.

#### 8. When the native field is enough

`Input type="date"`: any day will do, the browser's language is fine, and nothing is marked. The docs say so on `Input` and
`DatePicker`, and the pattern `date-range-filter` keeps its two native fields.

## Not in this decision

- Times, week or month pickers, preset ranges ("Last 30 days").
- Two months side by side; a list of years to jump to (type the date); a `Calendar` that picks a range.
- Reading month names (`31 Dec 2026`), and other calendars than the Gregorian.
- A reason for a switched-off day.
