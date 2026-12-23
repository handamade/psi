# One announcer (D180)

Date: 2026-12-23. Status: **Implemented** on branch `claude/d180-announcer-fe94f7`.

Six requests about what Psi says to a screen reader, and one about the words it says. The first real
use is a consumer app whose own announcer must be the only one speaking. The owner approved the scope and the
defaults below.

D180 was checked free on `main` and every remote branch at spec time.

## What was there

1. **Six places spoke, each by itself.** `Field`, `Combobox`, `Select`, `Textarea`, `PointTooltip`
   and the toasts each had a live region. Most had an `announce` prop, on by default, so an app with its own
   announcer had to find each one, and a new one could arrive with any release.
2. **`PointTooltip` could not be silenced** (D165), so neither could the charts.
3. **The only `announce()` needed toasts.** `useToast()` throws without a `ToastProvider`.
4. **A toast raised while a `Dialog` was open was silent.** An open modal makes everything outside it inert, and
   Chromium drops inert live regions from the accessibility tree (measured in D177).
5. **In a hand-written `<label>` around the control, the live text joined the control's name:** `Select` while
   loading, and `Combobox`, whose "Show options" button joins it as well.
6. **Fixed English words had to be replaced one component at a time,** the word before struck text on every struck
   `Tag`.

## Decisions

### D180: `PsiProvider`, one announcer and one set of words for the app

#### 1. The provider

```tsx
<PsiProvider announce={false} onAnnounce={(message, { politeness }) => announcer.say(message, politeness)}>
```

- **`PsiProvider`, not `AnnouncerProvider`,** because it also holds the words. It is optional. It renders no element
  around its children, only two visually hidden live regions after them, one polite and one assertive.
- **`announce`**, default true. False: no Psi component has a live region, toasts included.
- **`onAnnounce(message, { politeness })`** gets every line Psi's components say, spoken or not, as `Combobox`'s
  `onAnnounce` does. Pair it with `announce={false}`, or each line is said twice. The message is a string unless
  the app gave the component a React node, in `loadingMessage`, say. For a toast or a `Field` error it is always
  the text as shown.
- **A component's own `announce` prop wins, both ways.** With it set, that component ignores the provider: true
  gives it a live region of its own, as today, and false silences it. Its lines do not reach the provider.
- **Without a provider every component speaks as before,** with one exception, a defect: section 4.
- **A provider inside another** adds to it. It uses the outer regions, its words are laid over the outer ones, and
  `announce` or `onAnnounce` set on it hold for its part of the page. With `announce` set to true it has regions of
  its own, where it stands: the way to be heard in a native modal that is not Psi's.
- **Put it outside `ToastProvider`.** Inside, it could not reach the toasts; a development build warns.

#### 2. `useAnnouncer()`

- `const { announce } = useAnnouncer()`, then `announce(message, { politeness })`. It needs no toasts.
- With `announce={false}` on the provider, the line goes to `onAnnounce`, so shared code can call it anywhere.
- With a `ToastProvider` and no `PsiProvider` it speaks through the toasts' region. With neither it throws, as
  `useToast()` does, because a silent handle hides the mistake.

#### 3. How a line is spoken

- **Each line is an element added to the region,** and leaves after a second, as D90 and D91 have it.
- **It is written 100ms after it was asked for,** and 100ms after the last dialog opened or closed. "Saved" is often
  announced in the same handler that closes the dialog; written at once it would land in the dialog that is going
  away. It also gives a new region time to be known before its text changes.
- **A new line from the same component replaces its last one,** so arrow keys on a chart do not build a queue. Lines
  from the app never replace each other.

#### 4. Inside an open dialog

- **While a `Dialog` is open the regions are in the topmost one,** and move with it: into a nested dialog when that
  opens, back when it closes. `Dialog` itself renders nothing new; the regions are there only while a provider, or
  a toast region, needs them.
- **Toasts too, with or without a provider.** This is the one change for an app that adds nothing: a toast or an
  `announce()` raised while a dialog is open is now heard. The toast still cannot be clicked until the dialog
  closes.
- **Without a provider, a toast raised just before the dialog closes** is said on the page. For that the toast region has
  a pair of its own there while a dialog is open and for about a second after.
- A line is not carried back: said in the outer dialog, it is gone when an inner one has opened and closed.
- **Not covered without a provider:** a toast added in the same update that opens a dialog. The toast region is live at
  that moment and inert the next.
- A toast region that is itself inside the dialog needs no help and gets none.
- Only Psi's `Dialog` counts. A native modal of another library is not seen (section 1). React Aria hides the page in
  its own way, so the regions carry `data-react-aria-top-layer`, which it leaves exposed.
- **Not covered:** a native modal of another library opened on top of a Psi `Dialog`, and outside it in the DOM. Lines go to
  the Psi dialog underneath.

#### 5. What each component does under a provider

| Component | Under a provider |
| --- | --- |
| `Combobox`, `Select`, `Textarea`, `PointTooltip`, `Pagination`, `CursorPagination` | No region of their own; the line goes to the provider |
| `Field` | **Keeps its own.** The error line on screen is the live region (D175). Speaking it elsewhere would leave it in place as plain text and say it from another element, later. The provider switches it off, and `onAnnounce` gets it |
| Toasts, `Announcement` | The toast region is a plain landmark. The provider says each one: the status word, the message and the action's text, without the dismiss button |

A component joins through `useVoice(announce)`, its own `announce` prop left without a default: it renders its live
region only when `ownRegion` is true, and passes each new line to `say`. `Pagination` and `CursorPagination`
speak since D182 and join the same way.

When a line is said does not change: the count after filtering, a loading `Select` that has focus, a `Textarea` near
its limit once typing pauses, and so on.

#### 6. `PointTooltip` and the charts

- **`PointTooltip liveRegion`**, because `announce` is already its text. False: no region. **`onAnnounce`** gets each
  line, as on `Combobox`.
- **`BarChart` and `LineChart`: `announce` and `onAnnounce`,** the names every other component has.

#### 7. A `<label>` around the control

- **`Select`: solved under a provider,** where no live text is inside the label.
- **`Combobox`: not solved by it.** Its buttons and its open list are in the label too. `Field`, or a `<label
  htmlFor>` beside it, is the supported way.
- **A development build warns** for a `Combobox`, and for a `Select` with its own region, inside a `<label>`. Not when
  `aria-label` or `aria-labelledby` names the control, which wins over the label.

#### 8. The words

- **`words`** on the provider, one object. Two entries serve several components: `struck`, for `Tag`, `StatusTag`,
  `Text` and `DescriptionItem`, and `status`, for `Toast`, `Banner` and `InlineAlert`. The rest are by component, under
  the name of the prop they stand in for: `words={{ Combobox: { clearLabel: "Leeren" } }}`.
- **A prop wins, then the nearest provider, then English.** `null` drops a word where the prop allows it.
- Two words had no prop, and are only here: `Tag.removeLabel` ("Remove", before the tag's own text) and
  `Split.collapsedText`.
- **Words that depend on a number are functions,** as the props are, so a translation brings its own plural.
- **Not included:** number and date formats, and the charts' words, which stay props. `psi-charts` is a package of its
  own and would need a public way to read them.

#### 9. Small things that came with it

- A Storybook story tagged `no-vr` gets no screenshot.
- The MCP's empty search fits its pattern rows to the last character of its budget, not to the last ten: the 74th
  component name had cut one of them to three words.

## Out of scope

- Components that have always been silent (`Banner`, `InlineAlert`, `CopyButton`, `Count`): the app still says these.
- How long a toast stays.
- A queue with priorities, or a log of what was said.

## Verification

- Unit: the regions, the timing, replacement, moving between dialogs, `StrictMode`; each component without a
  provider, with one, with it off, and with its own prop; the words.
- In a browser (`announcer.interaction.spec.ts`), read from Chromium's accessibility tree: which live regions are
  exposed and what they hold, with no dialog, in one, in a nested one and after each closes; a toast in a dialog
  with and without a provider; a `Select`'s name in a label.
- **What this cannot show** is a screen reader speaking. The pull request lists what to listen for.
- `vr`: nothing changes. A story with nothing to look at has the tag `no-vr` and gets no picture.
