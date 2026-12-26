# Fields and dates: a combo box that can start over, options an app draws, fields that survive a reset (D226)

Date: 2026-12-26. Status: **Implemented** on branch `claude/d226-fields-dates`.

What D210 and D211 left open in `Combobox`, `Select`, `Checkbox`, `Switch` and the date fields. The owner approved the scope on
2026-12-26; the defaults below are this spec's. D226 was checked free on `main` and every remote branch at spec time.

## What was tried first

On `main` at `f4c315b3`, each in a failing test.

| Claim | Outcome |
| --- | --- |
| A `Combobox` whose app sets `value` to `null` at the first edit loses the text under the typing | Holds. "Amsterdamx" became "" |
| A controlled `Select`, `Checkbox` or `Switch` drifts from the app's value after a form's reset | Holds for all three |
| `RadioGroup` and the other fields do the same | Does not hold: they follow since D158, D175, D199 and D211 |
| *Not claimed:* an uncontrolled `Checkbox` or `Switch` reports its first press after a reset | Does not. `onChange` is not called, and the box changes |

The last one is React's: it remembers the last `checked` it saw, and the browser's reset goes past it.

## Decisions

### D226: a field keeps what the person is typing and what the app holds, and an app can draw what it lists

#### 1. `Combobox`: a value that goes while the text is edited

- **A `value` that becomes empty while the user is typing leaves the text alone.** Any other new value still replaces it, and so does an
  empty one when nobody is typing: after a pick, a revert, a clear or a reset. No prop: the old behaviour lost what was being typed.
- **`clearOnEdit`**, single-select, `false` by default. The first edit drops the value: `onValueChange(null)`, so a form cannot submit
  a value that the text no longer shows. What gives an edit up brings back the label **and** the value: *Escape*, *Enter* with nothing
  highlighted, leaving the field, and turning it off. An emptied text that is left stays empty, as it does without the prop, and
  *Escape* brings back both.
  - Why a prop, when an app can clear the value itself: it cannot bring it back. Psi reports that the edit was given up, and no longer
    knows the value, so each app would keep a copy and the rules for it.
  - A value or a reset from the app in the meantime wins: there is nothing to bring back any more.
- **`onAnnounce(message, kind)`**: `"results"`, `"loading"`, `"no-match"` or `"no-options"` (`ComboboxAnnouncementKind`). An app that does not
  speak a kind leaves it out without comparing texts. `moreMessage` is still not handed over: it is the app's own text, and `"results"` is the
  moment to say it.
- **`openOnPress`**, `false` by default: a press on the text opens the list, as the chevron does: the whole list, the picked option
  highlighted. A press in an open list only moves the caret. A press on a tag, a button or the field's label does not open it. Off by
  default, because it would open a list in every app over what stands below the field.

#### 2. `Combobox`: options drawn by the app

- **`renderOption(option, state)`** draws what stands beside the check mark, in place of the label and the description. `state` is
  `{ selected, highlighted, disabled }` (`ComboboxOptionState`). What is `null`, `undefined` or `false` keeps Psi's own drawing, for one option that needs none.
- **The words stay plain text.** `label` is typed, filtered, shown in the field and on a tag. The option's name is its `label` and `description`, set
  as `aria-label`, so a flag or a code that is only drawn is not read. What should be heard goes in `description`.
- Psi keeps the row, its padding, the check mark, the highlight and the press. Nothing in it can be pressed by itself: a listbox has
  no buttons. The mark is centred on what is drawn.
- The option keeps its type. An app with more to draw looks it up by `option.value`. A type parameter on `Combobox` was rejected: a list
  written without a type would take on a narrower one, and a `filter` that reads `description` would stop compiling.
- **Drawing only the rows in view is not here.** It comes with the way `Table` does it (D221).

#### 3. Fields after a form's reset

- `Checkbox`, `Switch` and `Select` draw themselves again once the browser has reset them, as `RadioGroup` does. A controlled one shows the
  app's value; an app that sets its state in `onReset` gets that. `Checkbox` and `Switch` without `checked` report the first press after it.
- `onChange` is not called for a reset: it is the browser's event, and the browser sends none.
- The Forms guide no longer asks for `onReset`, except to bring the app's own state back to where it started.

#### 4. `Switch` with no visible label

- It answers to a press in 36 by 24px: 2px above and below its track, as `Checkbox` (D199) and `Radio` (D211) do. **It takes no more room**, so no
  layout moves; it was thought that it would be 4px higher.

#### 5. Dates and times

- **`isTimeUnavailable(time, date)`** on `DatePicker` and `DateRangePicker`, with `time`. It is `isDateUnavailable` for a time: `true`, or the reason
  as text. On a range a third argument says which end, `"start"` or `"end"`. `time` is `"HH:mm"`, or `"HH:mm:ss"` to the second.
  - A time that is off is the problem `"unavailable"`, the word a day has. A new word would break each app that has a message for every problem.
    The browser's own message is "Choose another time.".
  - **A time nobody gave moves to the nearest one that is on**, as it moves into `min` and `max` (D210): forward first for a date and a start, back first for
    an end. With office hours from 9 to 17, a pressed day starts at 09:00 and ends at 16:59 without a `fallbackTime`. One that the reader gave is never moved: it stays when another day is pressed, and its problem shows. In the range's calendar a day whose time is off is still that end.
  - In the panel the time's field is marked, and the reason stands under the times.
- **Arrow Up and Down step the time** in the panel's time fields: the hour, the minute, the second or the half of the day that the caret is in, which is
  then selected. They carry, 09:59 to 10:00, stop at the day's ends and at `min` and `max`, and pass over what is off. Not in the field outside,
  where Down with Alt opens the panel and most of the text is a date.
- **The quick choice in force is marked**: `aria-current`, not `aria-pressed`, because a second press does not undo it; an accent tint and an edge, with no change of width. In force is the one whose value the field
  holds. A choice is worked out for that when the field is drawn, against the day the calendar marks. One made from `now`, as "Last hour" is, never
  has that value again, so the one pressed last stays marked until the value or the day changes. One is marked at most: the one pressed last, else
  the first.
  - **It reaches apps that have quick choices**, and their `value` functions now run while drawing too. One that throws is not in force.

## Not in this decision

- Week and month pickers, a list of hours, and arrows in the field outside the panel.
- A type parameter for an option's own data; long lists that draw only the rows in view.

## Verification

- Unit: each prop, each reason and order of calls, the resets, the search for a time, the steps.
- In a browser: the switch's target by pointer, a real reset, the press on the text and on the label, the drawn options with axe.
- The pictures: drawn options, a time that is off, the marked quick choice, in the light and the ember theme.
