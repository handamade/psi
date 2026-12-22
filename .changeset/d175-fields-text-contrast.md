---
"@handamade/psi-react": minor
"@handamade/psi-tokens": minor
---

Text you read in a form is now readable in every theme. Placeholders and the description under a field take a stronger grey that clears 4.5:1 (in the light theme they were at 2.84:1), and the token build now checks the text components draw, so a theme cannot bring it back. (D175)

New:

- `<Textarea softLimit>` lets text run past `maxLength`, says by how much, and tells a screen reader when typing pauses. `counterLabel` translates what a screen reader reads for the counter. The counter follows a form reset.
- `<Field controlWidth="toolbar">` gives a control the width it has in a `Toolbar`.

Changed:

- `Field` speaks only its error. The error line is always in the page as a `<div data-psi-field-error>`, so the first error is heard; the description is a plain `<p>` and is no longer announced.
- `error` on an `Input`, `Select`, `Textarea`, `FileInput` or `Combobox` outside a `Field` sets `aria-invalid` as well as the error border. Pass `aria-invalid={false}` to keep the border only.
- `Combobox` takes its id, description, required and invalid state from its `Field` the way every other control does.
- A control of your own drawn with `.psi-control` takes the toolbar's 200px width inside a `Toolbar`.
- `buildThemeCss` throws when a `componentOverrides` entry takes a component's text under 4.5:1.

Fixed: a `Field` inside a wrapper in a side-labelled `FieldStack` no longer lets a sized control run past the form, and `controlWidth` no longer stretches a visually hidden element.
