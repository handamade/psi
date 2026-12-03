# A file control: `FileInput` and `FileTrigger` (D158)

Date: 2026-12-03. Status: **Approved**, on branch `d158-file-control`.

D158 was free on 2026-12-03: D157 is the highest decision any spec on
`origin/main` claims, and there was no open PR. **Check it again when the PR
opens.**

## Why

Psi has no file control. `Input` leaves `file` out on purpose (D60), and D155
gave a consumer the wiring and the looks to build one. Two consumers have built
their own since, in two shapes:

1. **A form field.** A native file input in a `Field`, with its
   `::file-selector-button` drawn from Psi's button tokens. The browser writes
   "Choose file" and "No file chosen" in its own language, so the app cannot set
   the copy.
2. **A button.** A `Button` that clicks a hidden file input. It has no label, no
   file name and no field. It clears its value after each choice, so the same
   file can be chosen again.

## What's there today

Measured on 2026-12-03 with Playwright, on a native file input made transparent
over a box, with a `Field`-style label and a second `<label for>` that holds the
words "Choose a file". Chromium 149 and WebKit 26.5. **Firefox is not measured:**
its run produced nothing within the time limit on this machine.

| Question | Chromium | WebKit |
| --- | --- | --- |
| Accessible name | "Card file Choose a file" | the same |
| Value in the accessibility tree | "No file chosen", then "cards.csv" | not read |
| Enter and Space open the picker | yes | yes |
| `input.value = ""` fires an event | no | no |
| `form.reset()` | `reset` fires while the file is still there; it is gone a task later | the same |
| A `.pdf` dropped on `accept=".csv"` | **accepted**, with `input` and `change` | not tested |
| Two files dropped on a single-file input | ignored, no event | not tested |

**A defect in `Dialog`.** The HTML standard sends `cancel` from a file input when
its picker is cancelled, and that event bubbles. `Dialog`'s `handleCancel` does
not look at the event's target. A bubbling `cancel` dispatched on a file input
inside the built `Dialog` (Chromium) closed it, with the reason `"esc"`. So
cancelling a picker in a dialog closes the dialog, for any native file input. The
event was simulated. A real picker was not cancelled.

## Decisions

### 1. `FileInput`: a bordered box, for use in `Field`

```tsx
<Field label="Card file" description="CSV, up to 10 MB.">
  <FileInput name="cards" accept=".csv" file={file} onFileChange={setFile} />
</Field>
```

**Anatomy.** A box with `Input`'s border, radius and four heights. At the start
edge, a filled segment the height of the box holds the choose text. Beside it
stands the file's name, or the empty text in `--psi-fg-secondary`. A long name
ends in an ellipsis. A real `<input type="file">` with `opacity: 0` covers the
whole box, on top.

- The browser does the work: click, Enter, Space, a dropped file, `required` and
  its message, focus, and form submission.
- The segment is a `<label for>` the input, so its words join the name, after the
  `Field`'s label (D155 measured the same). It is under the input, so it takes no
  clicks. The label needs the input's id: the `Field`'s, the caller's, or one from
  `useId`.
- The name text is `aria-hidden`. The native input already exposes its own
  file's name, and a second copy would be read twice. When the box shows a name
  the native input does not hold, such as a saved file's, the text is also the
  input's `aria-describedby` target. Found in review: Chromium exposed that name
  nowhere. With no file, the browser exposes
  its own words in its own language. Psi cannot change them.
- The input carries `title=""`, so the browser shows no tooltip with its own
  words. A caller's `title` wins.
- **Looks** are `Input`'s in every state, read from the input with `:has()`: hover
  border, error border, the inset focus ring over any error, and disabled.
- The native input's own focus ring is transparent, as `.psi-control-input`'s is
  (D155), so one ring shows and the focus-ring gate still reads one.
- The segment does not change on hover. The whole box is one target and its
  border already answers.

**Props.**

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `size` | `24 \| 32 \| 40 \| 48` | `32` | |
| `error` | `boolean` | `false` | as on `Input`; a `Field`'s error also lights it |
| `file` | `{ name: string } \| null` | none | controlled when not `undefined` |
| `onFileChange` | `(file: File \| null) => void` | none | |
| `chooseText` | `string` | `"Choose a file"` | with no file |
| `changeText` | `string` | `"Change"` | with a file |
| `emptyText` | `string` | `"No file chosen"` | with no file |
| `ref` | `Ref<HTMLInputElement>` | none | the native input |

Native input attributes reach the input, except `type`, `size`, `value`,
`defaultValue` and `multiple`. `className` and `style` go to the box. The
`Field` wiring is `useFieldWiring`, as on `Input`.

**State.**

- *Uncontrolled*: the box shows the input's own file. It reads the file once on
  mount as well, because a browser may restore one.
- *Controlled*: the box shows `file.name`. `file` takes anything with a `name`, so
  an app can keep its own record of the file. When `file` is `null` and the input
  still holds a file, Psi clears the input. It checks after every change too, so
  an app that refuses a file by leaving `file` at `null` gets an empty input. It
  does not check on other renders. Found in review: the browser fires `input`
  before `change`, and a form that renders on `input` lost the file. An app that
  sets `file` later, after a check of its own, has already refused the file, so
  the docs say to set it at once, and to `null` if the check fails.
- `file` never puts a file *into* the input. Native form submission sends the file
  the user chose.
- **Why `file` exists.** `input.value = ""` fires no event, so an app that clears
  the input by ref would leave the old name on show. Clear it with `file={null}`
  or a form reset.
- *Form reset*: one task after `reset`, unless it was prevented, the box shows the
  empty text. If a file was there, `onFileChange(null)` runs, so controlled state
  follows the form.
- A picker cancelled by the user changes nothing, unless the browser itself
  empties the input and fires `change`. Then `onFileChange(null)` runs.

**Tokens.** A `--psi-file-input-*` family: `Input`'s keys, with
without `placeholder`, plus:

- `empty-fg`: `--psi-fg-secondary`. A prototype used the placeholder colour and
  the site gate's axe run failed it on contrast: "No file chosen" is text the user
  reads, so WCAG 1.4.3 asks 4.5:1.
- `segment-bg` and `segment-fg`: the semantic tokens of
  `--psi-button-neutral-bg` and `--psi-button-neutral-fg`.
- `segment-border`: `--psi-border-neutral`, a divider at the segment's end edge. In
  `light` the fill alone is hard to see on the canvas.

**Not taken:**

- *Styling `::file-selector-button`.* The browser writes the words.
- *A `Button` beside plain text.* It has no edge to line up with other fields, and
  its error look is a red edge on the button alone.
- *A `.psi-sr-only` input in a `<label>`.* D155's recipe stays for a trigger of an
  app's own. Covering the box also gives drops and places the browser's
  `required` message at the box.

### 2. `FileTrigger`: a `Button` that opens the picker

```tsx
<FileTrigger accept=".sqlite" onFileSelect={restore}>Restore a backup</FileTrigger>
```

- It renders `Button` with `type="button"` and, beside it, an
  `<input type="file" hidden>` with no `name`. Pressing the button clicks the
  input. The button is the only focus stop, and nothing joins a form's data.
- **Props**: `Button`'s, without `href`, `target`, `rel` and `type`, plus `accept`,
  `capture` and `onFileSelect: (file: File) => void`. A caller's `onClick` runs first, and
  `preventDefault()` in it keeps the picker closed. `ref` is the button.
- The input's value is cleared after each choice, before `onFileSelect` runs, so
  the same file can be chosen again. The `File` stays valid.
- The hidden input's `click`, `input` and `change` do not reach the elements
  around it. A row's `onClick` or a form's `onChange` hears only the button.
- It shows no file name and announces nothing. The app reports the result, as with
  `CopyButton` (D86).
- It is an action and not a field. The docs say to use `FileInput` in a `Field`
  when the file is one of a form's values.
- No tokens and no CSS Module. Every visual is `Button`'s.

### 3. `Dialog` acts only on its own `cancel`

`handleCancel` runs the consumer's `onCancel` as today, then returns when
`e.target` is not the dialog element. It neither prevents that event nor calls
`onClose`. This is a fix for every native file input in a dialog, not for
`FileInput` alone. It is not breaking: the documented behaviour is that Escape and
the browser's close request close the dialog.

### 4. `accept` is a hint, and one file at a time

- The docs of both parts say that `accept` filters the picker and is no check. A
  user can drop another type, and the server must check in any case.
- Neither part takes `multiple`. No consumer has asked, and a list of files needs
  its own design.

## What changes

| Area | Change |
| --- | --- |
| `packages/react/src/FileInput/` | New: component, CSS Module, stories, tests |
| `packages/react/src/FileTrigger/` | New: component, stories, tests |
| `packages/react/src/Dialog/Dialog.tsx` | Decision 3, with a test |
| `packages/react/src/Input/Input.tsx` | The `InputType` comment names `FileInput` |
| `packages/react/src/Field/Field.stories.tsx` | Unchanged: its story is D155's own-trigger recipe |
| `packages/react/src/index.ts`, `a11y-meta.ts`, `a11y.axe.test.tsx`, `scripts/emit-manifest.ts` | Both parts registered |
| `packages/tokens/src/components/file-input.ts`, `guidance.ts` and the component registry | The token family and its guidance |
| `packages/react/scripts/seed-patterns.test.ts` | `FileInput` joins the parts that take no children |
| `packages/docs` (`src/pages.ts`, `specimens/`, `examples/`), `packages/react/docs/` | A page for each part |
| `packages/react/llms.txt`, `packages/tokens/llms.txt`, READMEs and site prose | Rules for both parts; every component count goes from 60 to 62 |
| `apps/storybook/vr` | New baselines from CI's render |
| `.changeset/d158-file-control.md` | Minor, for tokens and react |

## Testing

Unit tests, `FileInput`:

- `Field` wiring: id, description, error and required, and the name "Card file
  Choose a file"; "Card file Change" once a file is chosen.
- Uncontrolled: choosing shows the name and calls `onFileChange` with the `File`.
- Controlled: the box follows `file`, not the input; `null` clears the input; a
  refused file leaves the input empty.
- `form.reset()` shows the empty text and reports `null` once. A prevented reset
  changes nothing. With no file it reports nothing.
- `disabled`, `ref`, `className` on the box and other attributes on the input.

Unit tests, `FileTrigger`: a press clicks the input; a choice calls
`onFileSelect` once and leaves the input empty; a prevented `onClick` opens
nothing; it does not submit a form; the form's data has no entry for it.

Unit test, `Dialog`: a bubbling `cancel` from a child leaves it open and is not
prevented; a `cancel` on the dialog still closes it.

Real browser (the Playwright specs D152 uses):

- `FileInput` opens the picker by click, Enter and Space, anywhere in the box.
- A dropped file is taken, and its name shows.
- A 32px `FileInput` and a 32px `Input` measure the same height.

axe runs on both parts. `form-field-multiple-labels` may report "needs review", as
D155 recorded.

**By hand, before the release:** cancel a real picker inside a `Dialog`, and try
`FileInput` in Firefox (name, drop, keyboard). Record both in the PR.

## Out of scope

`multiple`, a large drop zone, a highlight while a file is dragged over, upload
progress, previews, a clear button, and a file control inside `Toolbar` or `Menu`.

## Follow-ups

- The own-control guidance (D155) should name `FileInput` as the first choice, and
  the recipe as the way to draw a trigger of one's own. Done here in
  `llms.txt`; check the guides when the PR opens.
- Replace the two consumers' own controls once 0.43.0 is published.
