# Dates and times (D210)

Date: 2026-12-25. Status: **Implemented** on branch `claude/d210-dates-times-41ecd9`. Release: 0.49.0.

The owner approved the scope; the defaults below are this spec's. D210 was checked free on `main` and every remote
branch at spec time.

## What was there

- `DatePicker` and `DateRangePicker` (D203) hold a day. An app that needs a moment, such as a period in a log, built two
  text fields and a row of buttons of its own.
- A day that `isDateUnavailable` switches off says that it is off and not why.
- Text that `NumberInput`, `DatePicker` or `DateRangePicker` cannot read is reported as `null`. The app's `value` is
  `null` already, so setting `null` to empty the field changes nothing: the text, the red border and the refusal of a
  native submit stay.
- Safari sends the Enter that ends an Asian-language composition after the composition, with 229 for a key code. Only
  `Pagination` knew it (D200).
- `Input` takes a `prefix` (D199), `NumberInput` only a `unit` after the number.

## Decisions

### D210: a time is part of the same plain string, a date without a time is its whole day, and a changed `value` always replaces the text

#### 1. The value with a time

- `time="minute"` or `time="second"` on both pickers. Without it nothing changes.
- The value is `"2026-12-24T14:03"` or `"2026-12-24T14:03:12"`: what `<input type="datetime-local">` submits and
  `Temporal.PlainDateTime` writes. **It has no zone.** The app knows whose clock it is and turns it into an instant. A
  value with `Z` or an offset is refused with a message in development, because dropping the zone would move it.
- `value`, `defaultValue`, `min` and `max` may be written shorter or longer than `time`. Longer is cut, never rounded.
- **A date without a time** is the start of its day, `00:00`, and at the end of a range the end of its day, `23:59` or
  `23:59:59`. One rule for a day pressed in the calendar, a day typed alone, a `value`, a quick choice, `min` (start) and
  `max` (end). So `{ start: today, end: today }` is all of today with and without a time.
- `fallbackTime="09:00"`, and `fallbackTimes={{ start: "09:00", end: "17:00" }}` on a range, replace that time, but not for
  `min` and `max`. An app whose period ends *before* its end passes `end: "00:00"`.
- A time that the reader did not give moves into `min` and `max` on that day, so a day that can be pressed is never a
  problem. A typed one never moves.

#### 2. The time as text

- Written after the date and a space, always with two digits: `24/12/2026 14:03:12`, `12/24/2026 02:03:12 PM`. The
  separator, the digits, the 12 or 24 hour clock, the words for AM and PM and their place are the locale's, from `Intl`.
- `format` stays the date's alone. To change the clock, say so in the locale: `en-US-u-hc-h23`.
- Read: one or two digits for the hour, two for the rest, with `:` or `.` between; the locale's words for AM and PM, or
  `am`, `pm`, `a`, `p`, in any case. `2026-12-24T14:03` in every locale, and with a space where that is not the
  locale's own order with a 12 hour clock.
- **Not guessed.** Where the locale has AM and PM, `2:03` without one is `unreadable`; `14:03` and `0:03` can mean one
  thing. Seconds typed into a field to the minute are `unreadable` unless they are zero, and so is `24:00`.
- **Finished only when the field is left or Enter is pressed**, as a two-digit year is: a date without a time, and a time
  without its seconds.
- The placeholder follows the date's: `DD/MM/YYYY HH:MM:SS`. Where the letters of hour and second are the same (German),
  the hour's is H.
- The full keyboard on a phone: a number pad has no colon and no space.
- Full-width forms (`２０２６／１２／２４　１４：０３`) are read, as `NumberInput` reads them.

#### 3. The panel with a time

- Under the days: one text field "Time", or "Start time" and "End time", and a button "Done". They read and write what
  the field does, and change it as soon as a time is whole.
- **It stays open after a day is chosen**, because the time is still to come. Focus stays on the day. Done, Enter in a
  time field, Escape or a press outside closes it. Done and Enter go to a time that cannot be read instead.
- Escape does not finish a time: what is half typed goes with the panel. A press outside does, as leaving a field does.
- A time typed before a day is kept for the day, pressed or typed. A new day keeps the time that is there.
- In a range the times belong to the two ends, whichever day was pressed first. Once both days are chosen the line under
  the days says which they are.
- **Text fields, and no list of hours or arrows.** Typing is quicker, and `NumberInput` made the same choice. The
  browser's own `<input type="time">` follows the browser's language and not the app's, D203's reason against it.
- **No separate `TimePicker`.** Nobody asked for a time without a date, and the two parts of one value would need
  binding twice.

#### 4. No text is cut off

- A field with a time is at least as wide as its longest text, in a `Toolbar` too, where it grows past the toolbar's
  control width.
- A range that has no room for both on one line puts the end on a second one.

#### 5. Quick choices

- `presets` on both pickers: `[{ label: "Today", value: (today) => ({ start: today, end: today }) }]`. `value` is what
  the picker's `value` takes, or a function of `(today, now)`: `today` as the calendar marks it, and `now` as
  `"2026-12-24T14:03:12"`, both in `formats.timeZone` or on the reader's clock, read at the press.
- Psi has no words of its own for them. Today, Yesterday and Last 7 days are the documented example.
- **A row of buttons beside the field, not in the panel:** one press, and the choices can be seen. In a `Toolbar` they
  stand on its line, elsewhere below the field.
- A press fills the field and clears a problem on show, keeps focus on the button, reports once, and says the result once:
  `Last 7 days: 18 Dec 2026 – 24 Dec 2026`. A choice outside `min` and `max` is reported as a problem and not moved.
- An empty list keeps their place, for choices that load later: without it the field would move into a new element and
  lose the focus.
- With `presets` an element holds the field and the buttons. What went to the box goes there: `className`, `style`, and
  on a range also `ref`, the group's name and native attributes.

#### 6. Why a day is off

- `isDateUnavailable` may return the reason in place of `true`: `(date) => holidays[date]`. Nothing, `""` or `false`
  leaves the day on.
- The reason is part of the day's name, so a screen reader hears it on that day. A line under the days shows it for the
  day under the pointer, else for the one the keyboard is on; a press on a switched-off day goes there, for a finger.
- The line keeps its room once there was a reason, so nothing jumps under the pointer.
- For a typed date the app words the problem, and has the reason.

#### 7. Emptying a field from outside

- The field cannot know whether a `null` is new. It can see a **changed** `value`: `null` and `""` both mean empty, and
  a change from one to the other now replaces text that cannot be read. The change that stores what the field has just
  reported does not count.
- So an app with `null` in its state sets `""`. With React Hook Form, store unreadable text as `""`
  (`field.onChange(problem === "unreadable" ? "" : value)`), and `reset()`, `resetField()` and `setValue(name, null)`
  empty the field.
- On a range a change of either end replaces the unreadable text of both.
- What was rejected: a prop to count up is a `key` by another name; another value for unreadable text would break each
  app that tests for `null`.

#### 8. The Enter that ends a composition

- `NumberInput` and the pickers leave alone a key that belongs to an input method: `isComposing`, or key code 229.

#### 9. `NumberInput prefix`

- As `Input`'s: text or a node, in the same colour, with the same space. Text is part of the description, before the
  unit, and may be typed or pasted: `$1,250`, `-$5`, `$-5`.

#### 10. The text beside the problem

- `onValueChange(value, problem, text)` on `NumberInput` and `DatePicker`; on a range `text` is `{ start, end }`. It is
  what stands in the field at that moment, typed or written out.
- **It is not called more often.** It reports the value and the problem, so it stays silent from `1x` to `1xy`. A call at
  each edit would run code in every app that saves or counts there, for one that wants the text.
- The way round is in the forms guide: `onChange` runs at every edit. It does not run for a day picked in the calendar,
  nor for text typed before React was there, and `onValueChange` has the text of both.
- A range has no `onChange`. `onInput` on it hears every edit, and the two inputs have an attribute to tell them apart. A
  test holds that, as the guide now promises it.
- What was rejected: a callback for the text alone, a third one for each field; and the text in `onProblemChange`, which
  would be out of date with the next letter.

#### 11. Why a problem shows

- `onProblemChange(problem, reason)`, and `(problem, field, reason)` on a range, where the second place was taken. The
  name, the form and the words are those of `Combobox`'s `onInputChange` (D211) where they mean the same: `"typed"`,
  `"picked"`, `"cleared"`, `"set"`. Two are new: `"left"` and `"entered"`.
- `"typed"` is an edit that solves a problem or makes it another, and a field that a password manager fills in.
  `"picked"` is a day, a time in the panel or a quick choice. `"set"` is all that the app does: a value, a limit, a
  language, a form reset. A limit that the app changes in the same moment as an edit, in answer to it, counts as
  the edit: on a range the two cannot be told apart. `"left"` is also Alt and Down, which goes on to the calendar, and a field that is switched off.
- The reason belongs to the text it came with, not to the last event. A `min` that changes after the field was left says
  `"set"`, and not `"left"`. `internal/useProblemReport.ts` holds this for all three.
- **Each problem is still told once,** so leaving after *Enter* is no second call. The guide names the way
  round: the problem on show, kept from `onProblemChange` and read in `onBlur`. The last problem from `onValueChange` is
  no way: it does not hear of a value or a limit from the app. For a date the guide names the one case that differs.

## Not in this decision

- Hours that are switched off; a list of hours; arrows that step a time; `now` that follows the clock.
- Week and month pickers, and a zone to choose.
- A mark on the quick choice that matches: Today is another day at midnight.
- Escape that ends a composition in Safari, in `Dialog` and `Popover`: see *Limits*.

## Limits

- Turning `time` or `presets` on after the first render gives the field a new element: a focused one loses the focus. Its
  text, its value and its validity stay.
- A form that stores unreadable text as `null` and sets `null` changes nothing. That cannot be seen.
- An app that stores what it is given later than in the callback loses unreadable text when it does. It lost readable
  text before.
- An app's own test that compares every argument of a call, `toHaveBeenCalledWith("12.50", null)`, fails until it names
  the new one. The upgrade notes say so.
- `onValueChange` on a range names one problem. The binding for a form library is in the forms guide.
