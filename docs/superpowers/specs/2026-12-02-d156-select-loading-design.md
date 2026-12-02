# `Select` says when its options are loading (D156)

Date: 2026-12-02. Status: **Proposed**, waiting for approval. Branch
`claude/d156-select-loading-66c932`. Milestone: 0.42.0, "the consumer's own
controls".

D156 had no `## Decisions` entry in any spec on 2026-12-02. D154 and D155
belong to parallel work. **Check the number again when the PR opens.**

## Why

While the request for its options is in flight, a `Select` shows its
placeholder ("Choose…") and says nothing. It looks ready and empty.
`Combobox` has `loading` and `loadingMessage` for this; `Select` has neither.

## What's there today

Read on `main` at `81d2fa21`.

- `SelectProps` adds `children`, `size`, `error` and `ref` to the native
  attributes. The component renders one `<select>` and no wrapper.
- `Toolbar` and `Field` size that element by selector (`.toolbar > select`,
  `.toolbar > [data-psi-field] > :is(input, select, …)`, and every direct child
  of a `Field[data-control-width]`). A wrapper, or a visible line beside the
  `<select>`, would break them.
- `Combobox` `loading` (D130, D134): a status line inside the popup,
  `aria-busy` on the listbox, the last options stay, and one polite live region
  that speaks only while the list is open. `loadingMessage` defaults to
  "Loading…". `announce={false}` drops the live region.

**Measured with React 19.2.7 in Chromium and WebKit**, which agree in every
case. Firefox did not launch on this machine, so it is not measured. "Loads"
means: first render has only a placeholder, the next has options `a` and `b`.

| Case | Plain `<select>` while loading | After |
| --- | --- | --- |
| Controlled `value="b"` | shows "Choose…", submits `""` | `b` is selected |
| `defaultValue="b"` | shows "Choose…", submits `""` | **still "Choose…": the default is lost** |
| Controlled `value="b"`, options arrive without `b` | shows "Choose…" | shows "Choose…", submits `""`, while the caller's state says `b` |

So a form saved while its options load submits an empty value over the saved
one, and an uncontrolled default never comes back. A prototype of the design
below passes every case in the table's first two rows: it submits `b` while
loading and shows `b` afterwards.

## Decisions

- **D156 — `Select` takes `loading`: a "Loading…" option, shown in the closed
  control, that holds the value until the real options arrive.**

### 1. Four props, all optional

| Prop | Type, default | Against `Combobox` |
| --- | --- | --- |
| `loading` | `boolean`, `false` | same |
| `loadingMessage` | `string`, `"Loading…"` | `ReactNode` there. An `<option>` holds text only. |
| `loadedMessage` | `string`, `"Options loaded"` | there `resultsLabel(count)` speaks the count. `Select`'s options are children, and a placeholder is one of them, so a count would be wrong by one in most forms. |
| `announce` | `boolean`, `true` | same |

Leaving them out changes nothing: same DOM, no live region. Not breaking.

### 2. The status line is an `<option>`

A native list can hold nothing but options, so while `loading` is true Psi
renders one of its own before the caller's children:
`<option data-psi-select-loading>Loading…</option>`.

- **The select holds no value, or a value that no option has yet:** that option
  is selected, so the closed control reads "Loading…" instead of the
  placeholder. It is enabled, so its value is submitted.
- **The select holds a value that is among the options (a refetch):** the
  closed control keeps showing it, as a closed `Combobox` does. The "Loading…"
  option is the first row of the list, `disabled`, so it can be read but not
  picked. Keep passing the last options, as with `Combobox`.
- An option with the value `""` counts as no value. A select on "All"
  (`value=""`) reads "Loading…" until its options arrive.
- **Colour:** the closed control uses a new token, `--psi-select-status-fg`
  (`--psi-fg-secondary`, the same source as `--psi-combobox-status-fg`), while
  the loading option is selected. The chevron, border and size do not change.
  Psi has no spinner, and this decision does not add one.

**The control stays enabled and focusable, and it opens.** Disabling it would
drop focus for a user who is on it and take its value out of the form. Opened
early, it shows "Loading…" and whatever options the caller passes. A caller who
wants it locked passes `disabled`.

**`required`:** with no value, the loading option's value is `""` and it comes
first, so it is the placeholder option and native validation blocks the submit.
With a held value the field counts as filled.

### 3. A value the options don't hold yet

- **Controlled:** the loading option carries the caller's `value`. The form
  submits it, and when the real option arrives React selects it. `onChange`
  does not fire for any of this: nothing was picked.
- **Uncontrolled, first load** (`loading` true from the first render): the
  loading option carries `defaultValue`. When loading ends with it still
  selected, `Select` selects the real option with that value and makes it the
  form's default, so `form.reset()` returns to it.
- **Uncontrolled, the user picks something while it loads:** the pick stands.
- **Uncontrolled, a later load:** a pick that is still among the options stays.
  If the caller removes the options meanwhile, the pick is lost, as it is
  today. A dependent select (country, then city) wants that; otherwise keep the
  last options or control the value.
- **The value is still missing when loading ends:** the browser's rule, as
  today: the placeholder, or the first enabled option. Psi cannot show a value
  it has no text for. The caller renders an option for it.
- **No `valueLabel`** (`Combobox` has one). A caller who knows the label while
  loading renders `<option value="b">Berlin</option>` as a child, and the
  closed control shows "Berlin".

### 4. What assistive technology hears

- **Arriving on a loading select:** its value, "Loading…", is read like any
  other value. This needs no live region, and works the same inside and
  outside a `Field`.
- **Focus already on it when loading starts or ends:** a polite live region
  says `loadingMessage`, then `loadedMessage`. It speaks only while the select
  has focus, the counterpart of `Combobox` speaking only while open, so a page
  with five loading selects does not make ten announcements. Blur empties it.
- **`loadedMessage` is not said** when the select is invalid (`error`, or the
  `Field`'s) or when no enabled option has a non-empty value. "Options loaded"
  after a failure would be false.
- **The region** is a `.psi-sr-only` sibling after the `<select>`. It is
  rendered only when the caller passes `loading` (either value) and `announce`
  is true. It must exist before its text changes, and a select that never loads
  keeps its present DOM. It is out of flow, so it takes no gap in a `Field`
  grid or a `Toolbar`. No `Field` file changes.
- **With the `Field`'s lines:** the select's `aria-describedby` is not touched.
  The description or error stays in place, because the status is the control's
  value rather than a message about it. `Field`'s own live region speaks only
  when its message changes.
- **No `aria-busy`.** On `Combobox` it sits on the popup's listbox. A native
  `<select>` has no separate listbox element, so it would sit on the focused
  control, and ARIA lets assistive technology hold back a busy element's
  content, here the word "Loading…". Tests find the state by
  `[data-psi-select-loading]`.
- **A limit:** in a hand-written `<label>Plan <Select loading /></label>`, the
  region is inside the label, so its text joins the accessible name while it
  has any. `Field`, or a `<label for>`, has no such effect.

### 5. When loading fails

Nothing new is needed. The caller sets `loading={false}` and gives the `Field`
an `error` ("Plans didn't load. Try again."). That replaces the description, is
announced, describes the control, and draws the error border. `error` on a bare
`Select` draws the border only, and the caller supplies the text.

- **A saved value needs care here.** Once loading ends without options, the
  native select falls back to the placeholder and submits `""`. The caller
  renders an option for the saved value, or does not submit. The JSDoc says so.

### 6. Not taken

- **A line under the control.** It moves the page when it appears and again
  when it goes, and it breaks the `Field` grid and `Toolbar` rows.
- **`loading` replaces the children.** A refetch would blank a valid selection
  and empty a list the user has open.
- **Making the select controlled inside Psi** to keep the value. It would undo
  values written through a `ref` or `form.reset()`.
- A searchable select, fetching inside Psi, and changes to `Combobox`.

## Files

- `packages/react/src/Select/`: `Select.tsx`, `select.module.css`, tests,
  stories. A small `useLoadingOption.ts` holds the selection logic.
- `packages/tokens/src/components/select.ts`: `status-fg`. The contrast gate
  covers `fg-secondary` on `bg-primary`; the plan checks that it does.
- `packages/react/llms.txt`, `guidance.ts` (one rule), the `Select` docs page if
  it lists states, and a minor changeset.
- `packages/react/src/Field/` is not touched.

## Verification

- **Tests first**, red before the change:
  - without `loading`, the rendered DOM is identical to today's;
  - every case in section 3, asserting `value`, the displayed option and
    `FormData`, and that `onChange` does not fire;
  - `required` blocks with no value and passes with a held one;
  - the loading option is disabled on a refetch and enabled while it holds the
    value;
  - focus stays on the same element across `loading` true, false, true;
  - the live region: silent without focus; both messages with focus; silent at
    the end when invalid or empty; emptied on blur; absent with
    `announce={false}`;
  - inside a `Field`, `aria-describedby` is the same before, during and after;
  - `StrictMode` gives the same results.
- **A Playwright interaction spec** for the two first-load cases in a real
  browser, since jsdom's select is not the platform's.
- **Stories:** `Loading`, `LoadingWithAHeldValue`, `Refetching`,
  `LoadingInAField`. Baselines from CI's render. No existing baseline should
  change.
- **Not verified by any gate:** what a screen reader says, and what an already
  open native list does when its options arrive. That is the platform's
  behaviour.
- All five gates on Node 24, and `vr` in CI.
