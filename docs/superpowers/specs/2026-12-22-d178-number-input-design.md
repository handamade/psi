# NumberInput: exact decimals, the locale's marks, a unit (D178)

Date: 2026-12-22. Status: **Approved** scope; built on branch
`claude/d178-number-input-2762f0`. Release: 0.46.0.

D178 was checked free on `origin/main`, every remote branch and the open pull
requests at spec time.

## Why

Psi has no field for a number. `Input` passes `type="number"` through, and the
native control has three faults for a business form:

- **It loses decimals.** With `step="0.0001"` and the value `1.08500`, one Arrow
  Up gives `1.0851`. A price, a rate or a percentage has a fixed number of
  decimal places, and they are part of the value.
- **It hides what it cannot read.** Text the browser cannot parse gives
  `value === ""`, the same as an empty field. How it reads a comma depends on the
  browser and its language, not on the page's.
- **It has no unit and no grouping.** `1250000` is hard to check, and `80` does
  not say per cent.

The first use is a completion threshold in a consumer app's create form: a
percentage from 0 to 100 with two decimal places. The consumer stores exact
decimals.

## Decisions

### D178: a text field that reads the locale's own notation, reports a decimal string, and refuses what it cannot read

#### 1. The value is a decimal string

- `value` and `defaultValue` are `string | null`: a plain decimal (`"1234.50"`,
  `"-0.5"`), a point for the decimal mark, no grouping, and `null` for empty.
  `onValueChange(value, problem)` reports the same. Never a JavaScript number, so
  no digit is lost at any length.
- `fractionDigits={2}` fixes the decimal places: `12.5` is reported as `"12.50"`.
  Without it the places are kept as typed.
- `min`, `max` and `step` take a decimal string or a number. They are settings,
  written by hand, and `max={100}` is what everyone writes. A number is read by
  its shortest decimal form (`0.0001`, `1e-7`), so no float arithmetic happens.
- All arithmetic is on `BigInt`s scaled to the longer of the two fractions.
  `1.08500` stepped by `0.0001` is `1.08510`.

#### 2. The locale decides how text is read

`locale` is a BCP 47 tag, the runtime's own when left out, as in
`@handamade/psi-charts`. Its decimal mark, grouping mark, group sizes, digits and
minus sign come from `Intl.NumberFormat`. Psi formats with those same marks, so
the field always reads what it shows.

Read:

- the locale's digits, and ASCII, Arabic, Persian and full-width digits;
- the locale's decimal mark, once;
- the locale's grouping mark, when it separates well-formed groups: the locale's
  own sizes (`12,34,567` in `en-IN`) or threes. Also a space or an apostrophe in
  every locale, because neither is a decimal mark anywhere;
- one leading `-`, `−` or `+`, and the field's own unit at the end (`12.5 %`).

Refused, with the text kept as typed:

- a mark that is not the locale's: `1.5` in `fr`;
- a grouping mark that does not group: `1.5` in `de`, `1,5` in `en`;
- a group that starts with a zero: `0,123` in `en`, which no one groups;
- two decimal marks, two kinds of grouping mark, letters, `1e5`, `1m`;
- a tab or a line break between digits: two cells or two lines are two numbers. A
  browser drops the line break from a paste or makes it a space, so the field puts
  a tab in its place.

**`1,234` in `en` is 1234.** Another locale would read it as 1.234, but this field
writes 1234 that way itself, and people type it. The grouping shown when the
field is left confirms the reading. A field for a rate or a price sets
`grouping={false}`: a comma or point that would group is then neither shown nor
read, so `1.085` pasted into a German rate field is refused, not read as 1085.

The decimal key of a numeric keypad types the locale's mark, whatever the keyboard
layout sends (a French layout sends a point). That key has one meaning.

#### 3. Nothing the user typed is changed

- While the field has focus its text has no grouping, so the caret moves over
  digits only. Entering the field removes the grouping and keeps the caret and the
  selection on the same digits; with a pointer it waits for the release, so the
  caret lands where the user clicked.
- Leaving the field groups the number and pads it to `fractionDigits`. Nothing
  else: it never rounds, never clamps to `min` or `max`, and leaves text it could
  not read as it was.
- Text that arrives without focus, as a password manager fills it, is grouped and
  checked at once, because no leaving follows. Text typed before React hydrates the
  server's HTML is kept, and reported.

#### 4. Problems are reported, and the app words them

`NumberInputProblem` is one of:

| Problem | When | `value` |
| --- | --- | --- |
| `"unreadable"` | the text is not a number in this locale | `null` |
| `"too-precise"` | more decimal places than `fractionDigits` | as typed |
| `"too-low"` / `"too-high"` | outside `min` / `max` | as typed |

- `onValueChange`'s second argument is the problem of the text at that moment, so
  an app that saves as the user types can tell unreadable text from an empty
  field.
- `onProblemChange(problem | null)` is for the error message. It is called when a
  problem should be shown, on leaving the field or pressing Enter, and when it is
  solved. It does not fire while a number is half typed: `1,` on the way to
  `1,234` is not a mistake. A problem in the `value` the app passes is reported at
  once. Wire it to the Field's `error`.
- While a problem is shown the field takes the error look and `aria-invalid`.
- A native form submit is blocked by a custom validity, as Combobox's `required`
  is. `problemMessage` words the browser's bubble; its defaults are English.

#### 5. Spinbutton only with a step

- **Without `step`: a plain text box.** The APG's spinbutton is a control whose
  value the arrow keys change. A field that does not step would announce arrow
  keys that do nothing.
- **With `step`:** `role="spinbutton"` with `aria-valuenow`, `aria-valuemin` and
  `aria-valuemax` (each only when there is one) as plain decimals, and
  `aria-valuetext` as the locale writes the number. The text is set for every
  value: browsers keep `aria-valuenow` as a float (Chromium holds
  1.0850000381469727 for `1.08500`, measured, beside the exact text). Empty or
  unreadable: neither, which ARIA defines as no current value.
- Arrow Up and Down step. Page Up and Page Down, optional in the APG, take ten
  steps. A step stops at `min` and `max`. It adds to the value and does not snap
  to a grid. An empty field steps from 0. Unreadable text does not step.
- **Home and End move the caret.** The APG sets the minimum and maximum with them,
  but also says a script must not take the keys that edit text. In a field that
  is edited by hand, Home before retyping the first digit would replace 80 with 0.
  Combobox made the same choice.
- With a modifier key held, an arrow is the browser's.
- `step` does not validate: `12.5` with `step={1}` is accepted. `fractionDigits`,
  `min` and `max` are the limits.
- The mouse wheel changes nothing: it is a text input.

#### 6. The unit

- `unit="%"` shows after the text, in `fg-secondary`, at the end of the box.
  Clicking it focuses the field.
- A screen reader hears it once, as the first part of the field's description. The
  visible unit is `aria-hidden`, so a hand-written `<label>` around the field does
  not add it to the name, and it is not in `aria-valuetext`.
- `unitLabel` is what is read when the symbol reads badly: `unit="kg"
  unitLabel="kilograms"`.

#### 7. The rest is Input

- Sizes 24, 32, 40 and 48; without `size`, 32, or 24 under compact density (D174).
  `error`, `disabled`, `readOnly`, `required`, `placeholder` and every native
  attribute go to the `<input>`, and so does `ref`. `className` and `style` go to
  the box, as on FileInput. A Field wires it with `useFieldWiring`.
- A Toolbar gives it the same width as an Input.
- `name` goes on a hidden input that submits the plain decimal, or an empty string
  when the field is empty or unreadable. A form reset returns an uncontrolled
  field to `defaultValue`; a controlled one shows its `value` again.
- `inputMode` defaults to a numeric pad only when the pad can type every value the
  field takes: `"decimal"`, or `"numeric"` with `fractionDigits={0}`, when `min`
  is 0 or more. Phone pads have no minus, and show the device's decimal mark, so a
  `locale` with another mark gets the full keyboard.
- Tokens `--psi-number-input-*`: Input's keys with the same values, plus
  `unit-fg` and `unit-gap`.

## Defaults chosen

| Question | Default |
| --- | --- |
| Shorthand (`1m`, `250k`) | Out of scope; refused as unreadable |
| Visible step buttons | None. Typing is faster for a percentage or an amount, arrows cover small changes, and two buttons inside a 24px box miss the 24 × 24 target |
| Order of the description | Unit, then the Field's message, then the caller's |
| Text alignment | Start, as every field; figures are tabular |
| Page keys | Ten steps, not a prop |
| Problem shown while typing | Not until the field is left; once shown, until solved |
| Range on submit | Blocks a native submit, as `type="number"` does |

## Limits

- Clearing unreadable text from outside: the value is already `null`, so setting
  `null` changes nothing. Change the field's `key`, or reset the form.
- An application that controls the field must store every value it is given, one
  with a problem too. If it stores only good ones, `30` stops at its `3` when `min`
  is 20: that is what controlling means. The documentation of `value` says so.
- Undo ends where the field was left: grouping rewrites the text, and the browser
  drops its history then.
- Chromium fires no `blur` when a `<fieldset>` disables the focused field, and the
  field cannot see it. It shows its number without grouping until it is next left.
- A digit added to the grouped text before hydration (`1,234,5678`) is unreadable,
  and says so.
- Two lines dragged into the field (not pasted) reach it as one line with a space.
- `onProblemChange` is not called when the field unmounts.
- Server rendering without `locale` formats in the server's locale. Pass `locale`.
- What each screen reader says was not checked with one. The role, value and
  description are checked in Chromium's accessibility tree.

## Out of scope

- A unit before the number (`$`), and currency formats.
- `useNumberField`, the logic without the box.
- A range of two numbers.

## Testing

- **Unit:** decimals (parse, add, compare, exponents), reading and writing in `en`,
  `de`, `fr`, `en-IN`, `de-CH`, `es`, `ar-EG` and `fa`, and a round trip in each.
- **Component:** reporting, problems, controlled and uncontrolled, Field wiring,
  hidden value, stepping, ARIA.
- **Chromium:** typing, paste, the caret when grouping goes, click position, step,
  numeric keypad, submit, blocked submit, reset, wheel, sizes against Input, the
  accessibility tree, Toolbar width. In `en`, `de`, `fr` and `ar-EG`.
- `vr` for the stories, from CI's render.
