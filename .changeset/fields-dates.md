---
"@handamade/psi-react": minor
---

Fields that keep what you hold, options you draw, and office hours for dates (D226).

- **`Combobox` draws your options.** `renderOption` puts a flag, a name and a code in a row. The words stay plain text for typing, choosing and reading out.
- **`Combobox` can start over at the first edit.** With `clearOnEdit` the value goes as soon as the text is changed, and comes back with its label when the edit is given up.
- **`Combobox` keeps the text under the typing** when the app empties `value` meanwhile. It was lost.
- **`Combobox` takes `openOnPress`**, so a press on the text opens the list, and `onAnnounce` says which kind of line it hands over (`ComboboxAnnouncementKind`).
- **A form's reset leaves a `Select`, a `Checkbox` and a `Switch` with the value the app holds.** No `onReset` is needed for that any more.
- **A `Switch` without a visible label is easier to hit**: 36 by 24px, with the same drawing in the same room.
- **`DatePicker` and `DateRangePicker` take `isTimeUnavailable`**, which switches times off and says why. A day pressed in the calendar starts at the first time that is on.
- **Arrow Up and Down step a time** in the calendar's panel: the hour, the minute, the second or AM and PM.
- **The quick choice in force is marked.**

**Upgrade notes:**

- `Combobox`: `onAnnounce` gets a second argument, the kind of the line. A test of yours that compares all its arguments fails until it names the kind; a function passed by name gets it too.
- `Combobox`: a `value` that you set to `null` while the user types leaves the text. It emptied the field.
- `Select`, `Checkbox`, `Switch`: after a form's reset, one with a `value` or `checked` shows that again. It showed the one it started with. To start over, set your state in `onReset`.
- `Checkbox`, `Switch`: one without `checked` calls `onChange` for the first press after a reset. That press was not reported.
- `Switch`: one with neither `children` nor `description` answers to a press 2px above and below its track. Its size on the page is the same.
- `DatePicker`, `DateRangePicker`: the quick choice whose dates the field holds has an accent tint, an edge and `aria-current="true"`. Its width is the same.
- `DatePicker`, `DateRangePicker`: a `value` function in `presets` also runs while the field is drawn. It ran at a press only.
- `DateRangePicker`: with `time`, a day whose time is before `min` or after `max` stays marked in the calendar as that end, and the next press starts a new range. It lost its mark, and the press joined the other end.
- `DatePicker`, `DateRangePicker`: Arrow Up and Down in a time field of the panel change the time. They moved the caret to the start or the end.
