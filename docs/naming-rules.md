# How Psi names props

For whoever adds or changes a component. One thing has one name in every component, so a person who has used one can guess the next. `packages/docs/__tests__/naming-rules.test.ts` checks the rules marked with ✓ on every component. A name that has to differ goes into that test's `EXCEPTIONS` and into the table below, with the reason.

## Changes and values

- ✓ `onChange` is always the browser's own event. A component that reports a value calls `onValueChange(value)`.
- ✓ `onXChange` reports a change of the prop `x`: `open` and `onOpenChange`, `page` and `onPageChange`.
- ✓ `defaultX` is what `x` starts with when the app does not control it.
- A choice in a list or a group is `value`. A thing that is on or off by itself is `checked` when it is a checkbox (`Checkbox`, `Switch`, `MenuCheckboxItem`), and `selected` when it is not (`Card`, `Chip`).
- A handler named for an act says the act: `onSelect` on a menu item, `onCopy`, `onDismiss`, `onNext`.

## Opening and closing

These three stay apart because an app does a different thing in each.

- `onOpenChange(open)`: the component opens and closes by itself and tells you, as `NavGroup` and `Combobox` do.
- `onClose(reason)`: the app holds `open`, and the component asks to be closed: `Dialog`, `Menu`, `Popover`.
- `onDismiss()`: the reader put the thing away, and the app takes it out: `Toast`, `Banner`, `Tag`, `PointTooltip`.

## Looks

- ✓ `size` is a number of px, never a word.
- `variant` is how a component looks among its fellows (`accent`, `outline`), or what a message means (`Banner`, `Toast`). `status` is the state of the thing a `StatusTag` names. `tone` only colours text.
- `subtle` on `Tag` and `StatusTag` is a switch, while buttons have `accent-subtle` and its like. A tag takes a strong or a faint tint in every one of its variants; a button has only the pairs that are designed.

## Words and states

- `label` is the visible name of a component, `title` the heading of a surface, `description` the line that explains a control.
- A word that Psi writes and an app may replace ends in `Label`: `clearLabel`, `nextLabel`.
- `count` is a `Count` after a label, on every component that takes one.
- `error` on a control is yes or no, and paints it. `error` on `Field` is the message, because the Field is where the words stand.
- ✓ A yes-or-no prop is an adjective or a verb form: `disabled`, `clearable`, `loading`; not `isDisabled`. `hasPrevious` and `hasNext` say what a list has and stay.

## Refs

- ✓ A component that draws an element takes a `ref` to it. A field's `ref` is the control, not the box around it.

## Exceptions

| Name | Why it differs |
| --- | --- |
| `Combobox.onChange` | The old name of `onValueChange`. It still works, so that no app breaks. |
| `Combobox.onInputChange` | Its value is `inputValue`. `onInputValueChange` would read as the picked value. |
| `Table.onSelectionChange` | It reports the whole set of selected rows. `onSelectedChange` is one thing's own state, as on `Chip`. |
| `onProblemChange` on the number and date fields | It reports what is wrong with the text. The field finds that out itself, so there is no prop to set. |
| `Combobox.emptyMessage` | A list with no match says so in a line of its own, which may hold more than words. |
| `FileInput.emptyText` | The words in the field while no file is chosen. |
| `emptyLabel` on the charts | The words in a chart that has no data. |
| `Tooltip.ref` | It draws no element of its own. The trigger is yours and takes your ref. |
| `AppShellBanner.ref` | It draws no element. Its content moves into the shell. |
| `Announcement.ref` | It draws nothing. Its words are spoken by the app's announcer. |
| `PsiProvider.ref` | It draws no element. It is context. |

## Changing a name

A rename never breaks an app, before 1.0 too. The old name keeps working, is marked `@deprecated`, and warns in development with the new name. The new prop's description gets a "Changed in x.y.0" note.
