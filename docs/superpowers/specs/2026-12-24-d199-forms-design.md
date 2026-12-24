# Forms: held errors, focus by name, checkbox groups and richer text fields (D199)

Date: 2026-12-24. Status: **Implemented** on branch `claude/d199-forms-a21890`.

Requests about `NumberInput`, `Combobox`, `Field`, `Checkbox`, `Radio`, `Textarea` and `Input`, from a consumer app's
form work and from earlier decisions' follow-ups. The owner approved the scope; the defaults below are this spec's.

D199 was checked free on `main` and every remote branch at spec time.

## What was there

Read on `a645c36a`.

1. **`NumberInput` turned red on its own** once it was left or Enter was pressed with a problem in it
   (`NumberInput.tsx:372`, `:376`). `aria-invalid={false}` removed the attribute and left the border. A form that shows
   its errors at submission showed red with no reason beside it.
2. **`fractionDigits` was a limit and a filler in one.** With 2, `25` became `25.00`. Without it, no number of places
   was too many.
3. **A form that found `NumberInput` or `Combobox` by `name` got a hidden input** (`NumberInput.tsx:436`,
   `Combobox.tsx:718`). `focus()` on it does nothing and says nothing. With no value picked, `Combobox multiple` had no
   element of that name at all.
4. **A press on a `Field`'s label did nothing** for a `RadioGroup` or a `SegmentedControl`. D191 named them with
   `aria-labelledby`, because a `<label for>` cannot name a `<div>`; it cannot focus one either.
5. **No checkbox group.** An app built the list from each box by hand.
6. **No description under an option.** Text put in the label joined the option's name.
7. **A `Checkbox` with no visible label was an 18 by 18 target**, under the 24 by 24 of WCAG 2.5.8 but for its spacing
   exception.
8. **`Textarea` had no `size`**, so in compact density it was a 32 control's text beside 24px inputs, and it did not
   grow.
9. **`Input` was a bare `<input>`**: no room for a prefix, a suffix, a clear button or a show-password button.

## Decisions

### D199: a form decides when an error shows, and a name or a label reaches the control

#### 1. `NumberInput`

- **`showProblem`**, a boolean, `true` by default. `false`: the field does not mark itself for a problem of its own, so
  no red border and no `aria-invalid`. `error`, or the Field's, still does. `onValueChange` and `onProblemChange` are
  called as before, and a problem still stops a native submit. Turn it on once the form asks: `showProblem={submitted}`.
  A boolean and not a list of moments, because only the form knows when it was submitted.
- **`maxFractionDigits`**: more decimal places than this are a problem, `too-precise`, and nothing is filled up. With 2,
  `25` stays `25` and `25.5` stays `25.5`. Zeros typed past the limit are dropped, as with `fractionDigits`: `5.100` is
  `5.10`. The name is `Intl.NumberFormat`'s, shortened as `fractionDigits` is.
- **Both together** are a least and a most: `fractionDigits={2} maxFractionDigits={4}` shows `1.5` as `1.50` and
  accepts `1.2345`. A `maxFractionDigits` under `fractionDigits` counts as `fractionDigits`.
- `maxFractionDigits={0}` alone gives the phone keyboard with digits only, as `fractionDigits={0}` does.

#### 2. A name that reaches the control

- **`focus()` on the hidden input goes to the visible one**, with its options. The hidden input keeps the name and the
  plain value, so what a form submits does not change. Only that one element's own `focus` is replaced.
- **`Combobox multiple` with nothing picked** keeps one hidden input with the name, `disabled`: `form.elements` finds
  it, and a disabled input is never submitted.
- **The name does not move to the visible input.** A form library would then read the text on screen, `1.234,50` in
  German or a label instead of a value, and submit it. The value and the text differ on purpose.
- So a library that reads a field through its `name` or `ref` (`register` in React Hook Form) cannot bind these two. The
  props' docs say so, and a new guide, **Forms**, shows how to bind them with a value and a callback, how to hold errors
  until submission, and how to focus the first field in error.

#### 3. A press on a `Field`'s label

- It moves focus into the `RadioGroup`, `SegmentedControl` or `CheckboxGroup` that the label names: to the chosen
  option, else the first enabled one, and in a `CheckboxGroup` always the first enabled box, where Tab enters. It
  chooses nothing, as a press on a `Select`'s label opens nothing.
- **Only when the label has no control of its own.** With an `Input` beside the group in one Field, or while the
  `SegmentedControl` is a `Select`, the browser does it and this stays out.
- A press on a link or a button inside the label, and one a handler prevented, are left alone, as the browser does.
- With two groups in one Field, the first one.
- `Field group` has a `<legend>`, which moves no focus in any browser. It stays so.

#### 4. `CheckboxGroup`

- `value` and `defaultValue` are `string[]`, and `onValueChange` gets the new list. `name`, `disabled`, `orientation`,
  `aria-label` and `ref` are `RadioGroup`'s, with the same defaults and the same layout.
- Its options are `Checkbox`es with a `value`. **One without a `value` is not an option** and keeps its own state, which
  is what a "Select all" above the options needs.
- A ticked value goes at the end of the list and an unticked one leaves it, as in `Combobox multiple`. A value that no
  box shows stays in the list, so a filtered list loses nothing.
- `role="group"`, named by the Field's label or by `aria-label`. In `Field group` it adds no role, as `RadioGroup`.
- In a `Field` that is not a group, the boxes do not take the Field's `id`, message or `required`: they are the group's.
- **A required Field asks for at least one.** `required` on a checkbox means that this box must be ticked, so the group
  sets a validity message on its first enabled box instead, in the browser's own words for "select one of these". A
  screen reader is not told that a group is required, because no role for it exists; say it in the label
  (`requiredText`) or the description.
- After a form reset an uncontrolled group is back at `defaultValue`, and `onValueChange` says so if it changed.

#### 5. A description under an option

- **`description`** on `Checkbox` and `Radio`, after `Field`'s and `ComboboxOption`'s. 12/16 text in the secondary
  colour under the label, `--psi-checkbox-description-fg` and `--psi-radio-group-description-fg`. A press on it toggles
  the option.
- It is the option's **description and not its name**: the input is named by the label's text alone, through
  `aria-labelledby`, with the Field's label before it where the Field labels it. A caller's `aria-label` or
  `aria-labelledby` stands.
- The box stays beside the first line.

#### 6. A larger target with no visible label

- A `Checkbox` with neither children nor a description answers to 24 by 24px: its 18px box, 3px above and below it and
  6px before it. They take no room, so nothing beside it moves and a table row keeps its height. The 6px are not shared
  out on both sides, because what hangs out after the box would scroll a table whose last column holds it. The rule is on the label's own `::after`,
  as a grid item with a negative margin, with no `position`, which another decision is changing here.

#### 7. `Textarea`

- **`size`**: 24, 32, 40 or 48. It sets the text and the padding; the height is still `rows`. Padding is the space a
  control of that size has around its text: 4, 6, 8 and 10px.
- **Without `size` it follows density**: 32, or 24 under `data-psi-density="compact"`. At the default density nothing
  changes. The existing `--psi-textarea-font` and `--psi-textarea-padding-inline` are the row without a size, so an
  app's override still works outside a density region; there is no `--psi-textarea-default-*`. An element with
  `data-psi-density` sets both itself, as for every token compact changes, so the override must be repeated there. That
  is in the upgrade notes.
- **`maxRows`** makes it grow with its text, from `rows` up to that many, then scroll. `Infinity` has no limit. One prop
  and not a switch and a limit: `rows` is already the least.
- While it grows it has no drag handle: a dragged height would stop it from growing.
- With `field-sizing: content` the browser does it. Without it, a copy of the field, laid out off screen, is measured
  and the height is set before paint. The field itself is never collapsed to be measured, which is what makes a page
  jump. Text set through the `ref` with no event is not seen there until the next render.

#### 8. `Input`

- **`prefix` and `suffix`**, any content. Text is hidden from the accessibility tree and read as the first part of the
  description, as `NumberInput`'s `unit` is. Anything else is rendered as given: an icon hides itself, a button brings
  its own name. A press on either that is not on a control of its own focuses the input.
- **`clearable`** with `clearLabel`, `Combobox`'s names and word ("Clear"). The button shows while there is text and the
  field can be edited. It empties the field as typing would, so `onChange` runs and the browser can undo it, and the
  focus stays in the field. Not a tab stop, as in `Combobox`: the keyboard already empties a field.
- **`revealable`**, for `type="password"`. `showPasswordLabel` and `hidePasswordLabel`, "Show password" and "Hide
  password": the name says what the press will do, so there is no pressed state. It is a tab stop.
- **The password stays in the field.** It is not copied into another element, an attribute, state or a message. While it
  can be shown, spelling, correction and capitals are off, because a browser may send a text field's words to a
  spelling service. Submitting the form hides it first, so the browser does not keep it in its history of text fields.
- The words can be set once: `words.Input` on `PsiProvider`.
- **With any of the four, a box holds the input**, as `NumberInput`'s does: `className` and `style` go to the box, `ref`
  and native attributes to the `<input>`. `null` for `prefix` or `suffix` keeps the box and shows nothing, so one that
  comes and goes does not take the focus with it. **With none of them it is the same bare `<input>` as before.**
- The browser's own clear and reveal buttons are hidden where Psi draws one.

## Not in this decision

- A form library, the date picker, and creating options in `Combobox`.
- A description on `Switch`, and a larger target on a `Radio` with no label: nobody asked.
- `prefix` on `NumberInput`.

## Verification

- Unit: each prop, the name and description of an option, the group in and out of a Field, the reset, the relay.
- In a browser (`forms.interaction.spec.ts`): the label press, the target by pointer at each table row size, growing
  with and without `field-sizing`, the clear and reveal buttons with mouse and keyboard, sizes, forced colours, axe.
- `vr`: only the compact stories that hold a `Textarea` may change. Any other changed baseline is a defect.
