# Fields and dates: a combo box that can start over, options an app draws, fields that survive a reset (D226)

Date: 2026-12-26. Status: **Implemented** on branch `claude/d226-fields-dates`; long lists, added on
2026-12-27, on `claude/combobox-long-lists-e9fe76` (last part).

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
- **Drawing only the rows in view** is in the part of 2026-12-27, below.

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
- A type parameter for an option's own data.

## Verification

- Unit: each prop, each reason and order of calls, the resets, the search for a time, the steps.
- In a browser: the switch's target by pointer, a real reset, the press on the text and on the label, the drawn options with axe.
- The pictures: drawn options, a time that is off, the marked quick choice, in the light and the ember theme.

## Added on 2026-12-27: a `Combobox` with thousands of options

The second half of the drawn options, which waited for D221's way of drawing only the rows in view. The same decision, so no new number.

### Measured first

A production build, a `Combobox` in a `Field`, options of one line. Chromium on an Apple M1 Pro; from the key to the moment after the frame that
shows its result, in ms, the middle one of five. Beside it the same with the processor slowed down four times, the middle one of three. Other programs ran at the same time.

| Options | Opening | First letter | An arrow key | Opening, slowed | First letter, slowed |
| --- | --- | --- | --- | --- | --- |
| 100 | 11 | 7 | 5 | 41 | 34 |
| 1,000 | 34 | 24 | 6 | 145 | 115 |
| 5,000 | 133 | 101 | 15 | 638 | 458 |
| 1,000, `manyOptions` | 15 | 9 | 5 | 63 | 39 |
| 5,000, `manyOptions` | 19 | 10 | 3 | 68 | 47 |

- **The cost grows evenly.** There is no number of options at which a list turns slow, so none at which it should switch itself on.
- It is felt, more than about 100 ms, from some 700 options on a slow computer and from some 4,000 on a fast one. The docs say 500.

- With `manyOptions` some 5 of the 15 to 19 ms of the first opening go to finding the list's width. Below a few hundred options that is slower than drawing them all.

### Decisions

- **An app asks for it: `manyOptions`, `false` by default.** Switched on by itself above some number, it would change lists that are on
  screen today: a long name ends in "…" where it wrapped, a test finds 37 options where there were 1,000, and a list that loads
  would change its look on the way past the number. Without the prop nothing in the page is different.
- **What is drawn**: the options in view, fourteen either side, the highlighted one wherever it is, and empty elements that hold the room of the rest.
  Fourteen and not `Table`'s six, because WebKit scrolls first and says so afterwards: with six a quick wheel showed an empty place for a frame.
  The list shows eleven to twelve of the lowest options, those of 28px under compact density.
- **`aria-activedescendant` always names an option in the page.** The highlighted one is drawn in the same render that names it, then it is
  scrolled to, then what is around it is drawn, all before the browser paints. So the hook's `reveal` is not needed.
- **`aria-setsize` and `aria-posinset`** on each option, the place among those that the text leaves.
- **One height.** One line, or two for every option when any of the whole list has a `description`; a shorter one stands in the middle. This
  goes by the whole list and not by what is in view or typed, so nothing moves on the way. A text that does not fit ends in "…".
- **One width**, that of the widest option, as without the prop. When the list opens, each letter is measured once in its font and the twelve widest texts are found by adding up.
  The browser lays those out in an element with no height, and no drawn option has a part in it. To count letters is not enough: of codes of one length
  a third was cut. They are generated content, so that a test that looks for a text does not find it twice. With `renderOption` four options are
  drawn there instead, because only the app's drawing knows its width; they are hidden from a screen reader too.
- **A height that changes while the list is open**, with the density or because the app draws an option higher, is measured again.
- **`renderOption` with different heights**: all get that of the highest one met, and the option at the top of the view stays there. It can be
  seen, so a development build warns.
- **Groups**: a heading has another height, and one width and height are what makes a place findable. With a `group` in the list every option is
  drawn, as without the prop: slow and right, not quick and wrong. A development build warns.
- **Home and End** stay with the text, as in every `Combobox`. Up from the first option goes to the last one.
- Page Up and Page Down go ten options, stopping at the ends, as before.

### Keys of an input method, in every `Combobox`

Someone who writes Japanese, Chinese or Korean confirms a word with Enter and drops it with Escape. In an open list that Enter picked the
highlighted option and that Escape closed the list, both while the word was composed and with the one key that Safari sends just after it
(`keyCode` 229). Now every key of an input method is left to it, the arrows, Page Up, Page Down, Tab and Backspace too. An app's `onKeyDown`
still hears them. The Escape goes on to a dialog around the list, which leaves it alone in the same way (D227).

### In the shared hook

`useRowsInView` has two additions that `Table` does not use: `overscan`, how many rows are drawn past the view (six without it), and `settle()`, which measures and draws at once, for a list that has just
been shown. An element around the listbox has the height of the whole list: while rows are exchanged the gaps are out of the page for a moment, and WebKit
scrolled back into what was left.

### Left out

- Groups in a long list, and options of different heights.
- A long list that is a `Menu` or a `Select`.

### Verification

- Unit: what is drawn, its numbers, the keys, the filter, options that load, groups, both warnings.
- Unit, with events made by the test: the keys of an input method, during a word and just after one. Not tried with a real input method.
- In a browser, in Chromium, Firefox and WebKit: every option in its place and no empty place after each jump and in every frame of a wheel; the picked option in view from
  the first frame; one width; compact density, also changed while open; a dialog; without CSS anchors; axe in four themes.
- The pictures: one line, two lines and drawn options, in the light and the ember theme.
