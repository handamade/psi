# Busy buttons and a progress indicator (D184)

Date: 2026-12-23. Status: **Implemented** on branch `claude/d184-busy-progress-4f270d`.

Two requests from consumer apps. A button whose action is in flight has no look and no guard of its own, so each app
builds one, and one of them covers only submit buttons. And nothing shows, or says, that a task is running in the
background. The owner approved the scope and the defaults below.

D184 was checked free on `main` and every remote branch at spec time.

## What was there

1. **`aria-disabled` on Button and IconButton** (D179, 0.46.0) keeps focus and blocks the press. It says "off", not
   "working": the button fades and shows no loader.
2. **`IconLoader`** is an icon of eight equal spokes. It does not turn, and standing still it reads as an asterisk.
3. **`Skeleton`** stands for content that is coming, and is always `aria-hidden`. `Select` and `Combobox` have their own
   `loading`. Neither fits a task that runs beside content already on the page.

## Decisions

### D184: `busy` on Button and IconButton, and `Spinner`

#### 1. What `busy` does

- **`busy`, a boolean, default false,** on `Button` and `IconButton`, with any `type` and with `href`. `FileTrigger` takes
  it too, because it passes Button's props on.
- **The press is blocked as D179 blocks it:** `aria-disabled="true"`, no `onClick`, no submit by a press or by Enter in a
  field, no navigation. `onClickCapture` still runs. The element stays the same one, so focus stays.
- **A second press is blocked once React has rendered `busy`.** React renders a state change made in a click or submit
  handler before the browser's next event, so a double press runs the action once when the handler sets the state.
  `form.requestSubmit()` from script is not a press and is not blocked.
- **The press that sets `busy` on a link still opens it.** The browser follows a link after React has rendered what `onClick`
  set, so the link keeps its `href` one task longer, with the block already on. Dropped at once, as D179 did, the `href`
  took the first press with it: measured in Chromium and WebKit, no navigation and no download. `aria-disabled` set in
  `onClick` gets the same fix.
- **`disabled` wins** over `busy`: native `disabled` drops focus. Do not set both.
- **`busy` wins over `aria-disabled`,** its look included.

#### 2. How it looks

- **At full strength, not faded.** At 0.4 opacity the loader would be the faintest thing on the button, and it is the
  message. Hover and pressed colours are off, and the cursor is `progress`.
- **The width does not change,** in four cases, all in CSS on the DOM as rendered:

  | The button has | The loader |
  | --- | --- |
  | a leading icon, with or without a trailing one | takes the leading icon's place |
  | no leading icon, but one after a label in a `<span>` (D55), last or not | takes that icon's place |
  | text only | stands in the middle, and the label is not drawn |
  | an icon wrapped in an element of its own | the same: the whole content is not drawn |

- **Text only: the loader replaces the label.** It is as large as an icon at that size: 12, 16, 20 and 24px. The label keeps
  its room, so the width stays whatever the padding. The owner chose this over the first version, a loader of 10 to 16px
  beside the label in room taken from the padding: that one kept the words, but was small and tight.
- **The hidden label is still the button's name.** It is made transparent, not removed: `-webkit-text-fill-color` for bare
  text, which leaves the loader's `currentColor` alone, and `opacity` for elements. Forced colours give text its colour
  back, so there a cover in `ButtonFace` hides it.
- **The icon it stands in for is not drawn and takes no room, but stays in the accessibility tree:** an icon with a `<title>` or
  a label is part of the button's name.
- **An IconButton's loader is as large as the icon it replaces,** read from the child's `size` or `width`, or 20, an
  icon's default.

#### 3. What a screen reader hears

- **The name does not change.** The button gets a description, "In progress", so a user who lands on it hears why it
  is off (D179 asks for that reason). It joins the app's own `aria-describedby`.
- **It announces nothing by itself.** The user who pressed it knows. The app says the outcome, as it does today.
- **No `aria-busy`.** On a button some screen readers take it as "skip this for now".
- The description is a `<desc>` in the loader's SVG, reached by an `aria-describedby` that names the SVG. The loader is `aria-hidden`, so
  the text stays out of the name, and a `<desc>` has no tooltip. Of seven ways measured in Chromium and in Testing Library, naming the
  `<desc>` itself put "In progress" into the button's name in Chromium, and an `aria-label` alone was no description in Testing
  Library, so an app's own test would not find it.

#### 4. The loader

- **`IconLoader`, turned and shaded.** The spokes fade behind the leading one, so it reads as a turn even when it stands
  still.
- **It takes the colour of the text beside it.** Measured over all eight variants, the page's primary and secondary text, and the four
  themes, the leading spoke is at least 4.88:1, and the next two at least 4.01:1 and 3.33:1. The rest only shade the turn.
- **It turns in eight steps in 900ms,** one and a half times `--psi-duration-600`. This is the second motion on the raw scale,
  beside Skeleton's pulse (D86), and for the same reason: it does not end, so no preset describes it.
- **Under reduced motion it does not turn.** The animation is removed, not shortened: a zeroed period would flicker.

#### 5. `Spinner`

```tsx
<Spinner>Reading the card…</Spinner>
<Spinner label="Reading the card…" />
<StatusTag status="neutral" glyph={false}><Spinner size={12}>Reading</Spinner></StatusTag>
```

- **`children` is the visible text** beside the loader. **`label`** is its hidden text when there is none; default "In progress".
- **`size`:** 12, 16, 20 or 24, the loader's width in px. Default 16. The text keeps the font around it, and the loader sits on
  its first line when the text wraps.
- **It is a `<span>`** with the hook `data-psi-spinner`, so it fits in a sentence, a cell or a tag.
- **The text is said once when it appears, politely, and again when it changes,** through the D180 announcer where there is a
  `PsiProvider`. Without one the Spinner has a live region of its own, as every speaking component does. `announce` is the same
  prop too. The live region's line waits 100ms, so a task that ends at once says nothing there, and leaves after
  a second. `onAnnounce` gets the line at once, as every line (D180).
- **A text that changes inside its children is said too,** when a child holds its own state: the text is watched on the page.
- **The end is not announced.** A Spinner that goes away does not know whether the task worked. The app says so.
- **No `role="progressbar"`.** That role hides its own text from a screen reader. The words carry the status.
- A counter in the text ("12 of 240") would be said at each change: put it outside, or set `announce={false}`.

#### 6. The word

`PsiProvider`'s `words` gains one shared entry, **`busy`**, default "In progress": the description of a busy button and
Spinner's text when it has none. `null` drops the description; a Spinner always keeps a text.

#### 7. What an app may notice

- `Button` and `IconButton` call `useId` whether busy or not, so ids that React generates after them shift. A DOM snapshot
  that holds one changes.
- The `export-menu` and `table-toolbar` patterns built the state by hand, with `aria-busy`. They use `busy` now.

## Out of scope

- A determinate progress bar. `Meter` covers a value; progress of a task is a later request.
- `Skeleton`, `Select`'s `loading`, and a delay before the loader shows.
- `busy` on `CopyButton`, whose action ends at once.

## Verification

- Unit: the press by click, Enter, Space and implicit submission; `href`; the name and description; the word from the
  provider; Spinner's text, live region, provider and `announce`.
- In a browser: focus kept when `busy` is set on the focused button and on a link; a double press; a form submitted twice; equal width
  in every case at every size; the loader's animation with and without reduced motion; the description and the spoken line from
  Chromium's accessibility tree.
- `vr`: only new stories may differ.
