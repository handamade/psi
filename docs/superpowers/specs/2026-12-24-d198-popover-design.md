# Popover (D198)

Date: 2026-12-24. Status: **Implemented** on branch `claude/d198-popover-b41a60`.

A public `Popover`: a trigger and a panel that holds any content, such as a
filter form, a colour choice, or a short explanation with a link. It stays open
while the reader works inside it. The owner approved the scope; the defaults
below are this spec's.

D198 was checked free on `main` and every remote branch at spec time. D199 to
D202 are being built at the same time by other sessions.

## What was there

- `Menu` holds actions: `role="menu"`, arrow keys, and it closes on a choice. An
  app that put a form in one got the wrong role and lost Tab and the letters to
  the menu's keyboard. `Dialog` is modal: it covers the page the filter is about.
  `Tooltip` may hold nothing that can be pressed.
- The parts a popover needs exist: `usePopupPlacement`, `useAnchoredPopup` and
  the shared fit rule (D130, D131, D186), the focus contract (D147), the rescue
  (D152, D177) and the shared surface tokens (D179).

## Decisions

### D198: Popover is a non-modal dialog on the existing popup layer; the owner's `open` is the only truth; focus goes in and comes back by D147 and D152

#### 1. Shape

```tsx
<Popover aria-label="Filters" trigger={<Button>Filters</Button>}>…</Popover>
```

| Prop | Meaning |
|---|---|
| `trigger` | One element, as `Menu`'s. Psi adds `aria-haspopup="dialog"`, `aria-expanded`, `aria-controls` |
| `open`, `defaultOpen` | Controlled, or not |
| `onClose(reason)` | `"esc"`, `"outside"`, `"trigger"`, `"tab"` |
| `placement` | `Menu`'s four corners, default `"bottom-start"` |
| `width` | 240, 320 or 400. Without it, as wide as the content, up to 400 |
| `initialFocus` | As `Dialog`'s: a ref or a function |
| `onFocusReturn(event)` | `"close"`, `"rescue"` |
| `aria-label`, `aria-labelledby` | The name; one is needed |

Other attributes and `ref` go to the panel.

**`onClose`, not `onOpenChange`.** `Dialog` and `Menu` report a dismissal with
its reason, and an app that knows them knows this. Uncontrolled, a press on the
trigger opens it. **Controlled, the app opens it in the trigger's `onClick`, as
with `Menu`.** On a press while it is open, Popover reports `"trigger"` after the
trigger's own `onClick`, so `setOpen(true)`, `setOpen(!open)` and
`setOpen((o) => !o)` there all end closed.

A button inside that closes the popover needs the controlled form.

#### 2. The platform does not close it

The panel is `popover="manual"`, as `Combobox`'s is (D130), not `Menu`'s `"auto"`.
With `"auto"` the browser closes the panel before the app hears of it, so `open`
is not the only truth; an Escape pressed while focus is elsewhere arrives as
`"outside"`; and any other auto popover the app shows closes it. `Menu` keeps
`"auto"`.

- **Outside.** A pointer press outside the panel and the trigger reports
  `"outside"`. Nothing is cancelled, so the press also reaches the control.
- **Escape** in the panel, on the trigger, or while focus is nowhere or
  elsewhere on the page. Prevented, so a `Dialog` around it stays open until the
  next: `Dialog` and the `AppShell` sidebar leave the key while a popover inside
  them is open, wherever in them focus is. One that something inside already prevented, that a `Tooltip` took
  (D186), or that ends a composition is left alone. With another popover open
  inside, that one takes it.
- **Tab** past the last control, or Shift Tab before the trigger, moves on and
  reports `"tab"`, as `Menu` does (D102): a panel left open would cover the
  control that has focus (WCAG 2.4.11). Focus moved by code does not close it.
  The panel follows its trigger in the document, so Tab enters it from there.
- A modal `Dialog` over the page that does not hold the popover makes it inert,
  so presses and keys there are not about it: a confirmation opened from the
  panel leaves it open, and focus returns into it.
- A `Dialog` that opens with a popover open inside it (`defaultOpen`, or left
  open when the `Dialog` last closed) would cover it. The popover is shown again,
  above, and takes focus. While its `Dialog` is closed it takes no Escape.
- A `Dialog` rendered inside the popover is hidden with it but still blocks the
  page. Development builds warn; the guide says to render it outside.

#### 3. Focus

- **Opening:** `initialFocus`, else what the browser focused for the
  `autofocus` attribute, else the first control that takes focus (of radios, the
  chosen one), else the panel (`tabIndex={-1}`). React's `autoFocus` sets no
  attribute and runs while the panel is hidden, so it does nothing.
- **Closing:** to the trigger, by D147's rule, through `onFocusReturn`. Not after
  `"outside"` or `"tab"`, where the reader has chosen a place. After a press on
  the trigger also when focus is nowhere, because Safari does not focus a pressed
  button. Also when the control that closed it went away in the same update.
  It happens before any effect of that update, so a `Dialog` opened in its place
  returns focus to the trigger. If a `Dialog` was over the popover when it closed,
  it happens when that `Dialog` has gone.
- **Rescue:** when the focused control inside is removed or disabled (a "Clear"
  that goes once nothing is set), focus goes to `initialFocus`, else the panel.
  `Dialog`'s hook, told what "open" and "on top" mean here. It runs a frame
  later, a task before `Dialog`'s own, so inside a `Dialog` the nearer one wins.

#### 4. Name and role

`role="dialog"`, without `aria-modal`. No `aria-label` and no `aria-labelledby`
warns once in development. It is not named by its trigger, as `Menu` is: a
trigger often says what is set ("Status: open"), which is no name for a form.

#### 5. Look

`Menu`'s surface through the shared family: `--psi-popover-bg`, `-fg`, `-border`,
`-radius` and `-shadow` alias `--psi-popup-*`. Its own: `-padding` 16px, `-font`
14/20, `-max-width` 400px, `-max-height` 480px, `-focus-ring`. Compact density:
padding 12px and 12/16 text, by D174's rules.

- `max-height` is not the shared 320px: that cap is for rows, and a form of four
  fields is taller. Past it, or past the room beside the trigger, it scrolls.
- The width counts the padding and the border, and stops at the window. Without
  `width` it is the content's own: near an edge the panel moves, and does not wrap
  into a column.

#### 6. Placement

`usePopupPlacement` and `popup.module.css`. `position-area` uses the
`self-` keywords, so a corner follows the reading direction of the part of the
page it is in, also inside a page of the other direction. `Menu`'s corners still
read the page's (D186 left that open).

Where the browser has no CSS anchors, the script did not flip a corner or keep it
off the window's side edges. For a menu that costs a few rows. A 320px form would
run off a phone's screen. So `usePopupPlacement` takes `fit`: at a corner it then
flips, takes the other edge, slides, and caps on the larger side, as CSS does.
Popover sets it; `Menu` and `Combobox` do not, and stay as they were.

`useAnchoredPopup` now ignores a `toggle` from a popup inside its own. React
bubbles that event, so a popover inside another could close the outer one.

#### 7. Closed

The content stays mounted, hidden, as `Dialog`'s does, so a half-filled form
survives a close. An app that wants a fresh one renders it on `open`. Where the
Popover API is missing (jsdom) the `popover` attribute is left out, as on
`Tooltip`, and `hidden` stands in, so an app's tests find the content by role
exactly while it is open.

#### 8. Docs

A guide, "Choosing an overlay", says when each of `Tooltip`, `Menu`, `Popover`
and `Dialog` fits. A pattern, `filter-popover`: a Filters button that says how
many are set, a form in the panel, Apply and Clear.

## What later work may rely on

- **`usePopoverPanel`** (`src/Popover/usePopoverPanel.ts`, not exported from the
  package): the panel without the trigger. It takes `open`, `panelRef`,
  `anchorRef` (what the panel is placed beside, and what does not count as
  outside), `onClose`, `returnFocusTo`, `placement`, `initialFocus` and
  `onFocusReturn`, and does everything in 2 to 6. It returns `anchorProps`,
  `panelProps` and `close(reason)`. A date picker anchors it to its field and
  returns focus to its button. Keep the panel mounted and switch `open`: focus is
  handed back on that change, not on an unmount.
- **`usePopupPlacement` and `useAnchoredPopup`**: an option was added (`fit`),
  none changed. Submenus use them directly, with a side (`"end"`) as `Tooltip`
  does, which flips and slides without `fit`; `usePopoverPanel` is
  not for them, because a menu closes and moves focus by other rules.
- **`triggerElement`** (`src/internal/popup/triggerElement.ts`) finds the control
  in a trigger's wrapper, for `Menu` and `Popover`.
- `data-psi-popover`, `data-psi-popover-trigger` and the `--psi-popover-*` names
  are public.

## Not in this decision

- The date picker, submenus, hover cards, an arrow that points at the trigger,
  an opening animation.
- A trap for Tab. A task that must be finished first is a `Dialog`.
- Sides (`"start"`, `"end"`) as public placements: nobody has asked.
