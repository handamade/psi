# Fields and text contrast (D175)

Date: 2026-12-22. Status: **Implemented** on branch
`claude/d175-fields-text-contrast-e88660`. Release: 0.46.0.

A form's helper lines and placeholders are text a user has to read, and in light
they are too faint to pass WCAG AA. The same forms have small gaps in what they
tell a screen reader. This decision fixes both, and makes the token build refuse
the first.

D175 was checked free on `origin/main`, every remote branch and the open pull
requests at spec time. D174 (compact density) and D177 were already claimed.

## What was there

Read at `03b3de83`. Contrast measured from the built `dist/resolved/*.json`, each
translucent colour composited onto the surface as it is drawn.

**1. The faint colour carries text.** `fgTertiary` (the ink at 50%) is the colour
of `Field`'s message line and of every placeholder: `Input`, `Textarea`,
`Select`'s token and `Combobox`. No gate checks it.

| `fgTertiary` on | light | dark | acme | ember |
| --- | --: | --: | --: | --: |
| the page (`bgPrimary`) | 2.84 | 4.54 | 2.86 | 4.77 |
| a Panel or Dialog (`bgSecondary`) | 2.91 | 4.52 | 2.93 | 4.76 |
| a hovered row (`fillNeutral3`) | 2.80 | 4.39 | 2.82 | 4.62 |
| lowest of the eight surfaces | 2.72 | 3.82 | 2.77 | 3.99 |

**2. The checker blends a translucent text onto the wrong colour.** On a tint,
`checkContrast` composites the tint over the page for the background, then
composites the text onto the tint's *raw* colour. No gated pair has a translucent
text on a tint today, so nothing shipped wrong, but a pair added there would pass
falsely: `fgSecondary` on light's `fillTintDanger` reports 9.21 where a browser
draws 4.34.

**3. The gate reads semantic pairs only.** A theme that points a component's text
token somewhere else (`"field-message-fg": "var(--psi-fg-tertiary)"`) is checked
for scope and never for contrast.

**4. The focus ring is not gated on the status tints,** though the action inside
an `InlineAlert` or a `Banner` draws its ring there. Lowest today: 4.72 light,
6.96 dark, 5.13 acme, 6.71 ember, against a floor of 3.

**5. Field's live line speaks the description again.** One polite `<p>` holds the
error or the description, so fixing an error writes the description back into a
live region. A Field with neither mounts its live region together with its first
error, which some screen readers do not announce.

**6. Wiring.** A bare `error` draws a red border and tells a screen reader
nothing, except on `Combobox`. `Combobox` does its own wiring: a caller's `id`
beats the Field's, and a caller's `aria-invalid` is dropped. A control wired from
both the context and its own props names its message twice.

**7. Layout.** `controlWidth` sizes a visually hidden child as if it were the
control. A `Field` inside a wrapper in a side-label `FieldStack` still takes the
stack's subgrid, so its sized control does not shrink. A Toolbar's control width
misses a control box drawn with `.psi-control`. No `controlWidth` step equals the
Toolbar's 200px.

**8. Textarea's counter** says "characters" in English only, keeps the old count
after a form reset, and with `maxLength` cuts a long paste silently.

## Decisions

### D175: text a user reads clears 4.5:1 and the build checks it on component tokens; a Field speaks errors only; one wiring for every control

#### 1. The colours

- `--psi-field-message-fg` and the four `placeholder` tokens become
  `--psi-fg-secondary`. It is already gated at 4.5 on all eight surfaces.

  | `fgSecondary` on | light | dark | acme | ember |
  | --- | --: | --: | --: | --: |
  | the page | 4.85 | 8.00 | 4.99 | 8.48 |
  | a Panel or Dialog | 5.06 | 7.62 | 5.22 | 8.40 |
  | lowest of the eight surfaces | 4.51 | 5.92 | 4.62 | 6.26 |

- **No new "placeholder" colour.** Light's page has 4.85 to spare against 4.5, so
  a paler gated grey would be a second token nobody could tell from the first.
- `fgTertiary` keeps its value. It is for decorative marks: in light it does not
  reach the 3:1 that a meaningful icon needs either. The docs now say so.

#### 2. The gate

- `checkContrast` composites a translucent foreground onto the **effective**
  background. No existing pair's ratio changes.
- `nonTextPairs` gains `borderFocus` on `fillNeutral3`, `fillTintSuccess`,
  `fillTintWarning` and `fillTintDanger`, at 3: the backgrounds of `InlineAlert`
  and `Banner`.
- **A component text gate**, `packages/tokens/src/component-text.ts`, run by
  `gateTheme` for Psi's themes and for a theme built with `buildThemeCss`. Every
  component token that colours text (a `-fg` key or a `placeholder`) is resolved
  through its aliases, with the theme's `componentOverrides` applied, and held to
  4.5 on the surfaces it sits on:
  1. the surfaces named for it in a short table (a menu item on the menu and on
     its hover fill, an alert's text on all four alert fills);
  2. else its sibling background (`tag-danger-fg` on `tag-danger-bg`);
  3. else the page and the raised surface, `bgPrimary` and `bgSecondary`.

  So a new component's text token is checked without being registered. Exempt:
  disabled text (WCAG 1.4.3 exempts inactive controls) and `currentColor`. A
  literal colour is parsed and checked. A value the gate cannot compute
  (`color-mix()`, `oklch(from …)`) is skipped in Psi's own tokens and is a
  build warning in a theme's override.

#### 3. Field

- The error has its own line, a `<div aria-live="polite" aria-atomic="true">`
  mounted from the first render and empty while there is no error. The
  description is a plain `<p>`. Only one shows, and `aria-describedby` names it.
- Empty, the region is out of flow (`position: absolute`), so it takes no grid
  gap. It is not `display: none`, which would remove it from the accessibility
  tree and bring back the defect.
- `announce={false}` keeps the element and drops `aria-live` and `aria-atomic`.

#### 4. Wiring

- `useFieldWiring` takes `error` and sets `aria-invalid` for it, on `Input`,
  `Select`, `Textarea`, `FileInput` and `Combobox`. This reverses the
  "styling only" reading `Field.test.tsx` pinned: a red border with nothing
  announced is the worse failure.
- Order: the Field's error, then the caller's `aria-invalid`, then `error`. So
  `error aria-invalid={false}` still draws the border alone.
- `Combobox` uses `useFieldWiring`: the Field's `id` and `required` win, as on
  every other control. It keeps `aria-required` and its own custom validity.
- Repeated ids in `aria-describedby` are removed. No development warning: with no
  repeat there is nothing to fix.

#### 5. Layout

- `controlWidth` skips `.psi-sr-only` children, and `Select` drops its workaround.
- The subgrid applies to a stack's direct children only. A wrapped Field lays out
  on columns of its own, as `FieldStack`'s docs already said, and still stacks
  its label below 480px.
- `Toolbar`'s control width also reaches `.psi-control`, bare or in a Field.
- `controlWidth="toolbar"` binds a new `--psi-field-control-width-toolbar`, an
  alias of `--psi-toolbar-control-width`, so a theme that retunes the Toolbar
  retunes it too. An alias because component CSS reads its own tokens only.

#### 6. Textarea

- `counterLabel?: (length, maxLength) => string` is what a screen reader reads for
  the counter. A function, like `Combobox`'s `resultsLabel`, because word order
  and plurals differ between languages. Default: `"12 / 280 characters"`, as
  before, and `"32 characters over the limit of 280"` past the limit.
- The count returns to the text's real length when the form resets, uncontrolled.
  `FileInput`'s reset listener moves into a shared internal hook.
- `softLimit` (default false) leaves the native `maxLength` off, so text and pastes
  run over. The counter turns to the error colour past the limit, and a polite
  live region says `counterLabel` one second after typing stops, from 90% of the
  limit on. `announce={false}` leaves the region out, as on `Field`.
- `softLimit` does not mark the textarea invalid and does not block a submit: when
  to call it an error is the application's decision, through the Field's `error`.

## Defaults chosen

The scope was approved with its main defaults; these were picked while writing.

| Question | Default |
| --- | --- |
| Placeholder: the same grey as the helper line, or its own? | The same, `fg-secondary` |
| `error` beside an explicit `aria-invalid={false}` | The explicit value wins |
| Element of the error line | A `<div>`, so an error may hold block content |
| When `softLimit` starts speaking | 90% of the limit, 1 second after typing stops |
| `softLimit` past the limit | Red counter; no `aria-invalid`, no submit block |
| Component text gate in a consumer's theme | Refuses the build, like every contrast pair |

## What changes for a consumer

- Helper lines and placeholders are darker in light and lighter in dark. An
  application that relied on the faint grey to tell a placeholder from a value
  still has the value in `fg-primary`.
- `error` on a standalone control now sets `aria-invalid`.
- A test that finds a Field's error by `p` finds a `div[data-psi-field-error]`.
- In a Field, a `Combobox`'s own `id` is not used; set the Field's `htmlFor`.
- A theme whose component text or focus ring fails is refused at build.

## Out of scope, follow-ups

- **`fgSecondary` on a status tint is under 4.5 in light and acme** (lowest 4.34
  and 4.43, on `fillTintDanger`). No Psi component draws it there. A Field placed
  inside an `InlineAlert` or `Banner` would.
- **A hovered destructive `Menu` item in a dark theme derived from a brand** falls
  to 4.33 (`fgDanger` on `fillNeutral3`; 167 of 600 derived themes sampled, all
  dark). Psi's four themes pass. The derivation does not solve that pair, so the
  gate leaves it out rather than refuse themes Psi itself generated.
- **Storybook's token pages** caption their specimens in `fg-tertiary`.
- **One announcer for every live region.** Field's, Select's, Combobox's and
  Textarea's regions stay separate here, and Field's is kept to one element so a
  provider can take it over.
- What each screen reader says was not checked with one. The regions are checked
  in Chromium's accessibility tree.
