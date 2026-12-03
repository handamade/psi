# Combobox: a loading line only when there is nothing to show, a line for an empty list, and spoken lines for the caller (D159)

Date: 2026-12-03. Status: **Designed**, on branch `d159-combobox-status`.

D159 was free on 2026-12-03: D158 is claimed on the local branch
`d158-file-control`, and nothing claims D159. **Check it again when the PR
opens.**

## Why

D134 took part of a consumer's request about the status lines and left the rest
as follow-ups. They are three gaps for a list the caller reads from a server:

1. **The loading line shows beside options.** `showStatus` is `loading || empty`,
   so every read puts "Loading…" above the options still on screen, and the list
   moves down and back up.
2. **One line covers two facts.** "No matches" shows when typed text found
   nothing, and when there is nothing to choose from and nobody typed.
3. **`announce={false}` loses the filtered count.** With the built-in filter only
   the Combobox knows it. D134 told the caller to speak the lines itself, which
   works for a caller-owned list alone.

No known consumer is blocked on this. The one that asked has since built its own
combo box. It is worth doing for any caller-owned list.

## What's there today

Read on `main` at `00bd0899`, `packages/react/src/Combobox/Combobox.tsx`:

- `announcement` is `""` while closed, else the loading message, the empty message
  or `resultsLabel(count)`. The live region renders it, unless `announce` is
  `false`.
- `showStatus = loading || empty` decides the status line, and whether it joins
  `aria-describedby`.
- `expanded = open && !empty`, and the listbox is `hidden` while empty (D134).
- `edited` says that single-select text differs from the picked label.
- `moreMessage` describes the input. It is never spoken by the live region.

## Decisions

### D159: the status line shows only while no option does, in three kinds, and `onAnnounce` hands over each spoken line

**1. One status, four kinds.** While the list is open:

| Options shown | `loading` | Typed text | Status | Line in the popup | Spoken |
| --- | --- | --- | --- | --- | --- |
| some | no | any | results | none | `resultsLabel(count)` |
| some | yes | any | reading | none | nothing |
| none | yes | any | loading | `loadingMessage` | `loadingMessage` |
| none | no | yes | no match | `emptyMessage` | `emptyMessage` |
| none | no | no | no options | `noOptionsMessage` | `noOptionsMessage` |

- "Options shown" is `visible`, after the filter.
- "Typed text" is text that is not blank and, in single-select, that is `edited`.
  A picked label in a list opened by the chevron is not typed text.
- The listbox keeps `aria-busy` while `loading`, with options or without.
- `aria-describedby` names the status line exactly while it shows.
  `aria-expanded`, the `hidden` listbox and `moreMessage` do not change.
- **A read with options on screen is silent.** The live region is empty until the
  read ends. It then speaks the count, even when the count is the same as before.
- **The cost.** A sighted user sees no sign of a read while the last options stay
  on screen. The alternative moves the list on every keystroke. A caller that
  wants a sign can use `moreMessage`, which stands after the listbox.
- **"No matches" gives way to "Loading…"** when a new read starts with no options.
  Keeping the old line would say that the new text matched nothing before anyone
  knows.

**2. `noOptionsMessage?: ReactNode`.**

- When it is not set, it is `emptyMessage` if the caller set that, else
  `"No options"`. So an app that has translated `emptyMessage` never shows an
  English line it did not write.
- `emptyMessage` keeps its name and its `"No matches"` default.

**3. `onAnnounce?: (message: ReactNode) => void`.**

- It is called with what the live region would speak: `resultsLabel(count)`,
  `loadingMessage`, `emptyMessage` or `noOptionsMessage`. It is never called for
  silence.
- It runs in an effect, when the status's kind or the count changes while the list
  is open. A message's identity is not a trigger: a caller may pass a new React
  element on every render. Opening the list counts as a change. A status that
  passes through silence (reading, closed) and returns is spoken again.
- **`ReactNode`**, because the messages are. The defaults and `resultsLabel` are
  strings. A caller that passes strings gets strings.
- It runs whatever `announce` is. The docs pair it with `announce={false}`: with
  both on, each line is spoken twice.
- A new `onAnnounce` function on a render does not call it again.

**Not taken:**

- *A status object, `{ kind, count }`.* A caller would word each line again, and
  `resultsLabel` and the messages already do.
- *`moreMessage` through `onAnnounce`.* Psi does not speak it today. The caller
  owns that text and knows when it changes.
- *A spinner or a dimmed list during a read.* It is a new look and needs its own
  request.

## Compatibility

The loading line no longer shows beside options. That was documented, so it is
breaking under D150. `loading`'s JSDoc gets, as its last sentence:

> Changed in 0.43.0: the loading line shows only while no option does; before, it
> also showed above the options on screen. Use moreMessage for a line beside them.

An open, untyped, empty list says "No options" where it said "No matches", for an
app that set neither. `emptyMessage`'s JSDoc gets:

> Changed in 0.43.0: an empty list with no typed text says noOptionsMessage
> instead, which falls back to this message when you set it.

If the release is not 0.43.0, the number changes with it.

## What changes

| File | Change |
| --- | --- |
| `packages/react/src/Combobox/Combobox.tsx` | The status table, `noOptionsMessage`, `onAnnounce`, the JSDoc of `loading`, `emptyMessage` and `announce` |
| `Combobox.test.tsx`, `Combobox.d134.test.tsx` | Four tests expect "Loading…" beside options (the status line, the more line, the description, `loadingMessage`) and change to an empty list or to no line |
| `Combobox.d159.test.tsx` | New. See Testing |
| `Combobox.stories.tsx` | `OpenLoading` has no options. New: `OpenLoadingWithOptions`, `OpenNoOptions` |
| `apps/storybook/vr/combobox.interaction.spec.ts` | The loading test expects no line while options show |
| `apps/storybook/vr/stories.spec.ts-snapshots` | `open-loading` changes, two stories are new, all from CI's render. No other baseline moves |
| `packages/react/src/a11y-meta.ts`, `packages/react/llms.txt`, generated `packages/react/docs/Combobox.md` | The new rules and props |
| `.changeset/d159-combobox-status.md` | `"@handamade/psi-react": minor` |
| `CLAUDE.md` | The decision range |

## Testing

Unit tests, `Combobox.d159.test.tsx`:

- Loading with options: no status line, `aria-busy`, no status in
  `aria-describedby`, an empty live region. The read ends with the same count: the
  count is there again.
- Loading with none: "Loading…" in the popup, the description and the live region.
- No typed text and no options: "No options", by Arrow Down and by the chevron, in
  single-select with a picked label and in multi-select.
- Typed text and none: "No matches". Blank text: "No options".
- `emptyMessage` alone covers both lines. `noOptionsMessage` covers its own.
- `onAnnounce`: the count as the built-in filter narrows; nothing when a keystroke
  leaves the count alone; nothing on a plain re-render, with a new function or a
  new message element; loading, no match and no options; nothing on close; the
  same count again after a read; with `announce={false}` no live region exists and
  the calls still come.

Real browser: the existing caller-owned test, changed as above, and the height of
the first option's offset from the popup stays the same before and during a read.

## Out of scope

Every other open `Combobox` point: a pause before a typed text is reported, a
highlight switch, `defaultOpen`, a label map for multi-select, the target size of
the 24px buttons, and the `Field` id.

## Follow-ups

None known.
