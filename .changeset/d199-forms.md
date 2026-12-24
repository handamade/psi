---
"@handamade/psi-react": minor
"@handamade/psi-tokens": minor
---

Forms (D199).

- `NumberInput`: `showProblem={false}` keeps the field from turning red by itself, so a form can show its errors when it is sent. `maxFractionDigits` allows decimals without filling them up with zeros.
- `CheckboxGroup`: several choices from one list, with a `string[]` value, in a `Field` as `RadioGroup` is.
- `Checkbox` and `Radio`: `description`, a line under the label that is read with the option.
- `Input`: `prefix` and `suffix`, `clearable`, and `revealable` for a password.
- `Textarea`: `size`, and `maxRows`, up to which it grows with its text.
- A press on a `Field`'s label moves the focus into a `RadioGroup` or a `SegmentedControl`.
- A form that finds a `NumberInput` or a `Combobox` by its `name` and calls `focus()` reaches the visible field.
- A new guide, Forms: when to show errors, and how to bind these controls to a form library.

**Upgrade notes:**

- `Textarea`: under `data-psi-density="compact"` it has the text and padding of the 24px controls, 12px text for 14px, so it is shorter. Pass `size={32}` to keep it as it was.
- `Textarea`: an app that sets `--psi-textarea-font` or `--psi-textarea-padding-inline` on `:root` must set it on the elements with `data-psi-density` too, `"default"` included. Such an element now sets both itself, as it does for the tokens of the other controls.
- `Field`: a press on the label moves the focus into a `RadioGroup` or a `SegmentedControl` in it. It did nothing. The value does not change.
- `Checkbox`: with no visible label it answers to a press in 24 by 24px, 3px above and below the box and 6px before it, not in 18 by 18px. Its look and the height of a table row are the same. One whose `className` makes the label a flex box is 2px wider.
- `NumberInput`, `Combobox`: `focus()` on the hidden input that carries the `name` focuses the visible field. It did nothing.
- `Combobox`: with `multiple`, a `name` and nothing picked there is one disabled hidden input. There was none. It is not submitted.
- `Checkbox`, `Radio`: they take an id from React's `useId`, so a generated id elsewhere may differ in a snapshot.
