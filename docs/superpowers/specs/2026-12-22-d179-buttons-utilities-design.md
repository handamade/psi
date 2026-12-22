# Buttons and shared utilities: a disabled button that keeps focus, two rings, a popup surface, and a named Menu (D179)

Date: 2026-12-22. Status: **Implemented** on branch `claude/d179-buttons-utilities-e74515`.

Seven small requests from apps built with Psi, all about a button or about
markup Psi did not write. The owner approved the scope and the defaults below.

D179 was checked free on `main` and every remote branch at spec time. D175 and
D177 were open pull requests; D176 and D178 are left to the sessions they were
given to.

## What was there

1. **`aria-disabled` on a `<button>` did nothing.** `Button` and `IconButton`
   set the disabled look only for `:disabled`, or for `disabled` with `href`.
   A `<Button aria-disabled="true">` looked enabled, hovered, pressed, ran
   `onClick` and submitted its form. `disabled` is no substitute where the
   button has focus: the browser drops focus to the page.
2. **A button whose colour follows live data animates every update.** The
   feedback transition covers any change of `background-color` and `color`.
   Measured in a consumer app: 60 buttons at 20 updates a second doubled the
   main-thread time. Nothing said how to turn it off.
3. **`type` did not say that Enter in a field presses a button.** A
   "Try again" `Button` in a form is a submit button by default, so Enter in a
   field can press it.
4. **No class draws only the focus ring.** `.psi-link` and `.psi-control` each
   bring a whole look. A scrolling region or a focused heading needs the ring
   and nothing else, so consumer apps copied the two declarations.
5. **No class draws a popup's surface.** A consumer app's own popup restated
   Menu's border, radius, background, padding and shadow, and was edited each
   time Psi's changed.
6. **`Menu` had no accessible name unless the caller passed one**, although its
   trigger already names it on screen.
7. **Two focus rings in forced colours.** `.psi-control-input` and Combobox's
   input hold a transparent outline while the box around them draws the ring.
   Forced colours paint a transparent outline, so a second ring showed inside.

## Decisions

### D179: `aria-disabled` is the focusable disabled state, two ring utilities, `.psi-popup` on shared tokens, and Menu named from its trigger

#### 1. `aria-disabled="true"` on Button and IconButton

- **The attribute is the whole API; there is no new prop.** `true` and
  `"true"` count; `false` and `"false"` do not.
- **Look:** `disabled`'s: 0.4 opacity, `not-allowed`, no hover or
  pressed colour. Pointer events stay on, so a tooltip still works. In forced
  colours the text and border are `GrayText`, as the browser gives a native disabled button.
- **While it shows the focus ring it is 0.7, not 0.4.** Opacity fades the ring
  with the button: at 0.4 it measured 1.9:1 to 2.3:1 on the page, and 3:1 needs
  0.65 in light, the worst of the four themes. A native disabled button never
  has focus, so it never met this. A mask that fades the box and spares the ring
  was tried and dropped: WebKit clips the ring away.
- **The press is blocked where every press ends, in `click`.** Mouse, touch,
  Enter, Space, a form's implicit submission and `element.click()` all arrive
  there. Button cancels the event, so nothing submits or opens, stops it, so a
  clickable row around it does not take it, and does not call `onClick`. That
  is what `disabled` does too.
  A native listener inside React's root still hears it, and so does the browser
  before a server-rendered page hydrates.
- **To answer a blocked press** (say why nothing happened), use
  `onClickCapture`, which still runs. A link with no `href` turns Enter into no
  click, so Button makes that click itself.
- **With `href`** the button keeps its place in the tab order. It renders
  `<a role="link" aria-disabled="true" tabindex="0">` with no `href`, because a
  middle click or the context menu opens an `href` whatever `click` does.
  `disabled` with `href` is unchanged (D33) and wins over `aria-disabled`.
- **This is breaking** for a caller that passed `aria-disabled` and relied on
  `onClick` still running. The JSDoc says so with a `Changed in 0.46.0` note.

#### 2. The colour transition is documented, not moved

Moving the transition to `:hover` and `:active` would drop the fade when hover
ends. Instead: set `--psi-motion-feedback-duration: 0s` on the button, or on
the element that holds the live content. The preset is read through `var()`
where it is used, so an override on any ancestor reaches it. It turns off the
hover fade there too. The Button docs and the motion guidance say this.

#### 3. `type`'s JSDoc

It now says that Enter in a field presses the form's first submit button, and
that a button which does not submit takes `type="button"`. No default changes
(D87).

#### 4. `.psi-focus-ring` and `.psi-focus-ring-inset`

Each draws the shared ring on `:focus-visible` in `--psi-border-focus`, and
nothing at rest: the first outside the element, the second inside, for an
element whose outside ring would be clipped, such as a scrolling region. Each
works alone. With both, the inset one wins.

#### 5. `.psi-popup` and `--psi-popup-*`

- The shared popup family (D131) had `max-height` only. It gains `bg`, `fg`,
  `border`, `radius`, `padding` and `shadow`, at the values Menu and Combobox
  already had.
- `--psi-menu-*` and `--psi-combobox-popup-*` keep their names and alias the
  new tokens, so a theme retunes every popup in one place or one alone. Both
  gain a padding token, which was a literal in their CSS. **Nothing they draw
  changes.** `padding` must be one length, because the popups' size limits
  double it.
- `fg` is the text of Menu's items and Combobox's options too, so a popup's
  text follows its background. Secondary and disabled text keep their tokens.
- `.psi-popup` draws the border, radius, background, text colour, padding and
  shadow. It sets no font, size, position or overflow; cap a long popup with
  `max-block-size: var(--psi-popup-max-height)`.

#### 6. Menu is named from its trigger

- Menu finds the trigger's element in the DOM, gives it an `id` when it has
  none, and points the menu's `aria-labelledby` at it. Cloning an `id` onto
  `trigger` would overwrite one set inside it, and get lost in a `Tooltip`,
  which forwards nothing. An icon-only trigger's `aria-label` becomes the
  menu's name the same way.
- A trigger with its own `aria-labelledby` lends that value instead, since a
  reference is not followed twice.
- A caller's `aria-label` or `aria-labelledby` on Menu wins. `aria-labelledby`
  joins the declared props.
- The MCP's `check` no longer reports a Menu without `aria-label`: `trigger` is
  required, and its element names the menu whatever props it forwards.

#### 7. One ring in forced colours

Under `@media (forced-colors: active)` the inner input of `.psi-control` and
of Combobox takes `outline: none`. The box's own ring stays. In ordinary
colours nothing changes: the transparent outline there replaces the browser's
own.
`FileInput` has the same rule on an input at opacity 0, so nothing shows and
nothing changes.

## Out of scope

- A `loading` or busy `Button`. It can now be built on `aria-disabled`.
- A `Popover` component, and one stylesheet for Menu's and Combobox's
  placement rules.
- A scrolling-region component. It will use `.psi-focus-ring-inset`.

## Verification

- Unit: the press by click, Enter, Space and implicit submission; both href
  forms; the utilities' text and roster; Menu's name in each case.
- In a browser (`*.interaction.spec.ts`): focus kept, the look equal to
  `disabled`, no transition under the override, both rings, `.psi-popup` equal
  to Menu's computed surface, and one ring in forced colours.
- `vr`: only new stories may differ. Any other changed baseline is a defect.
