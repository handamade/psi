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
- `error` on an `Input`, `Select`, `Textarea` or `FileInput` sets `aria-invalid` as well as the error border. Pass `aria-invalid={false}` to keep the border only.
- `Combobox` takes its id, description, required and invalid state from its `Field` the way every other control does.
- A control of your own drawn with `.psi-control` takes the toolbar's 200px width inside a `Toolbar`.
- `buildThemeCss` throws when a `componentOverrides` entry takes a component's text under 4.5:1.

Fixed: a `Field` inside a wrapper in a side-labelled `FieldStack` no longer lets a sized control run past the form, and `controlWidth` no longer stretches a visually hidden element.

**Upgrade notes:**

- `Field`: always renders `<div data-psi-field-error aria-live="polite" aria-atomic="true">`, empty when there is no error. An error is in it, and no longer in a `<p>`. With `announce={false}` it has neither ARIA attribute.
- `Field`: the description has no `aria-live`, so a screen reader no longer announces a change to it.
- `Field`, `Input`, `Select`, `Textarea` and `Combobox`: placeholders and descriptions are a stronger grey.
- `Input`, `Select`, `Textarea` and `FileInput`: `error` sets `aria-invalid="true"`, outside a `Field` and in one that has no error. Pass `aria-invalid={false}` to keep only the border.
- `Combobox`: in a `Field` it takes the Field's `id`, not its own, and `required={false}` no longer undoes the Field's `required`. In development it warns about an `id` of its own there.
- `Combobox`: keeps an `aria-invalid` you pass, unless its `Field` has an error. It used to drop it.
- Controls in a `Field`: `aria-describedby` names each `id` once.
- `Textarea`: the counter you see is `aria-hidden`, beside a visually hidden copy for screen readers, so a test that reads its text gets both. It follows a form reset.
- `FieldStack`: has `data-psi-field-stack`. A `Field` inside a wrapper in a side-labelled stack no longer shares the stack's columns.
- `Toolbar`: a control of your own with `.psi-control` is 200px wide.
- `FieldControlWidth`: gains `"toolbar"`, so an exhaustive switch needs the new case.
- `buildThemeCss` and `psi-theme`: also throw when a component's text falls under 4.5:1, with your `componentOverrides` applied, or when `borderFocus` falls under 3:1 on the neutral or status fill of a banner or alert.
