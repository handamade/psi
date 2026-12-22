# Table toolbar: active filters, column settings and export (D169)

Date: 2026-12-08, updated 2026-12-10. Status: **Approved by the owner on 2026-12-10; every open question answered.** On branch `claude/project-thread-4rxtux`.

**Read "Changes at build time, 2026-12-22" first: it replaces the parts of this
document it names.**

D169 checked again on 2026-12-10 when the PR opened: D168 is on `origin/main`,
D170 is claimed on `claude/project-thread-kwgxy0` and D171 on
`d171-split-panes`, both of which name D169 as this draft's. Nothing else claims
it.

Marked **Guess** wherever this draft decides something nobody has asked for or
measured. Each guess is also an open question at the end.

## Changes at build time, 2026-12-22

Built on branch `claude/d169-table-toolbar-a40bf7`. What moved between approval
and the build, and what the build settled:

1. **No `size` parameter (replaces question 7).** It was chosen "until it is
   settled where density lives", and D174 settled that:
   `data-psi-density="compact"` makes every sized control default to 24. Every
   control in these patterns takes no `size`, so the toolbar follows the screen
   it is on with nothing to pass. An explicit `size` would do the opposite,
   since it always wins over density. `Tag` has one size in both.
2. **A preset here is a hand-written module, not one generated from
   `compose`.** D143's generator emits `useState` lines and one element. It has
   no lists, no promise, no effect and no focus call, and these presets are
   made of those. A pattern may now name a module
   (`"module": "column-settings.tsx"`, in `packages/react/patterns/presets/`).
   Its text is the pattern's `preset`, and the same file is what Storybook
   mounts and the tests drive. D77 and D143 both refused a second,
   hand-synced copy; there is still one copy. `compose` stays, as the
   structure an agent reads and the validator checks, and a test holds it to
   the module: the same components and props, the same content, the same
   inputs. The rule is narrow. A module is for a rendered list, an async action
   or a focus move; validation refuses one on a pattern that uses anything only
   the generator reads; it may import only `react` and
   `@handamade/psi-react`; and it passes every gate a generated preset does.
   Every other pattern stays generated.
3. **`table-toolbar`'s preset is self-contained.** Its module imports the other
   three; the build writes them out in one file, so what is pasted compiles.
4. **`style` on `Toolbar` is accepted** by the validator, as a pass-through
   attribute. No gap to record.
5. **Pattern counts** come from the manifest: 25 before this decision (D177
   added `reveal-once`), 29 after.
6. **Things the spec left open, settled in the build:**
   - *Focus during an export.* The closed menu gives focus back to the
     trigger, and a `disabled` button cannot hold it. So the trigger is
     `aria-disabled`, D179's disabled state that keeps focus: it looks and
     answers as disabled, and focus never moves. Dismissing a refusal returns
     to the trigger too.
   - *The menu has no `aria-label`.* Its trigger names it (D179).
   - *A refusal is spoken.* `InlineAlert` is not a live region, so the preset
     gives it `role="alert"`, as `destructive-confirm` does.
   - *A move is spoken.* After Move up, focus stays on a button whose name did
     not change, so a screen reader says nothing. A visually hidden
     `role="status"` line inside the dialog says "Status, 2 of 5". Inside,
     because an open dialog silences a region outside it.
   - *When to announce a removed filter.* The screen passes `results`, its own
     words for what is shown now ("42 results"), or `null` while it loads. The
     preset waits for the removed filter to be gone and `results` to be there,
     then announces once. Two quick removals make one announcement.
   - *Why Apply is disabled* is said in the dialog's description: "Show at
     least one".
   - *Default clears a width and a pin* along with the order and visibility:
     it restores the screen's default, and `null` is that default.
   - *A refusal under an open Columns dialog* is shown but probably not
     spoken, since the dialog silences what is outside it. It is still there
     when the dialog closes, so this is accepted.
   - **Guess:** `pinned` in the layout entry is typed `"start" | "end"`. The
     table-at-scale work owns it and may change it.
7. **The MCP overview loses its topic titles.** The empty-query overview is
   capped at 6000 characters, and at 29 patterns each one's intro had shrunk to
   three words. D100 dropped the title from pattern rows, where it only repeats
   the id; topic rows repeat it too, so they now lose it as well. Intros come
   back to 31 characters, and every intro stays readable through 32 patterns.
   Keyword searches are unchanged. The next lever is still D100's: stop
   listing patterns at about 40.

## Why

A consumer's list screens put the same three controls around every table, and
Psi has a recipe for none of them:

1. **Active filters.** The filters in force, as removable tags between the
   filters and the table. Removing one reruns the query without it.
2. **Column settings.** Show or hide columns and change their order, restore the
   screen's default, and keep the layout per user.
3. **Export.** One control that offers the table in several file formats,
   holds while the file is made, and says so on the screen when it is refused
   ("Too many rows to export. Narrow the filter.").

The consumer built all three on another component library, about 500 lines
across five files, and wired them into more than twenty list screens.
Nothing in them is specific to that consumer. The recurring parts are what Psi
should own: the layout of the row, the accessible names, where focus goes, and
the busy and refused states of an export.

## What's there today

Read on `main` at `bc3684e`:

- **`filter-toolbar`** composes a `Toolbar` with a search `Input`, a `Select`
  and one `Tag` standing for "an active filter". It does not name the tags as a
  group, offer Clear all, or say what a dismissed tag does to focus.
- **`filter-form`** is the labelled, submitted form (`as="form"`, Find). It has
  no Reset, and no place for the filters that the last submit applied.
- **`Tag` with `onDismiss`** already does the per-tag work: its dismiss button
  is named "Remove " plus the tag's text (D130, D153), and focus moves to the
  next tag's dismiss button when one goes (D147).
- **`Menu`** has `MenuItem`, `MenuText` and `MenuSeparator`. It has no checkable
  item, so a column list cannot be a menu without a new item kind.
- **`Dialog`** has `title`, `footer` and `dismissible`. A column list fits in it.
- **`Toolbar`** wraps on overflow and has `gap` and `align`, but no way to push
  a group to the end of the row. `Stack` is vertical only.
- **`bulk-action-bar`** already carries an Export button, as a bulk action on
  selected rows. That is a different control: it exports the selection, not
  the filtered table, and has no formats.
- **Icons**: no download, no columns, and no plain arrow up (`IconArrowDown`
  and `IconArrowUpRight` exist).

## Decisions

### D169: a table's toolbar is a pattern of existing components, plus three icons

No new component. Three patterns, each usable alone, and one that composes them.

**1. `active-filters` pattern.**

- A `Toolbar` named "Active filters" (`role="group"` comes from the label),
  holding one dismissible `Tag` per filter in force. A tag's text is the filter
  as a person reads it: "Status = Pending", "Submitted: last 7 days".
- **Clear all**, a ghost `Button` at the end, when two or more tags show. One
  tag needs no Clear all: its own × does the same thing.
- With no filter in force, the row renders nothing, not an empty group.
- **The tags show the filters applied, not the ones being edited.** Under
  `filter-form`, a field changed and not yet submitted does not add a tag.
  Under `filter-toolbar`, where every change applies, the two are the same.
- **Focus.** `Tag` already moves focus to the tag now in its place (the Focus
  guide). When the last tag goes, or Clear all is pressed, the row goes too,
  and `Tag`'s own fallback, "the element focused before the tag", is wherever
  the person happened to come from. **Decided 2026-12-10 (question 1):** focus moves
  to the table's container, which is a named tab stop (D126), sits where it
  did, and holds what changed. The preset wires `onFocusReturn` for it.
- **Announce the result.** Moving focus does not say what happened. After any
  tag is removed, the preset calls `announce()` once, politely, with the
  screen's own words, such as "Filter removed. 42 results". It does not
  announce while results load.

  The practice behind both:

  | Source | What it says | Fits |
  | --- | --- | --- |
  | Psi Focus guide (D147) | Focus moves only when it is lost; `ToastRegion` and an emptied `Menu` fall back to their container | A container in place is Psi's own fallback |
  | Roselli, "Where to put focus when deleting a thing" | Prior equivalent control, else its grouping container (for a table, its scrolling wrapper), else a heading; never nowhere; tell what happened through a live region | Table container, plus the announcement |
  | VA.gov focus management | Restore focus to a logical place when content is removed; don't move focus while results load, announce it | Move after removal, announce the count after load |

  **Not proposed:** the next focusable control (Export), which saves a key
  press but leaves the person unsure what was removed; the first filter field,
  which sends them backwards; and keeping an empty "No filters" group in the
  page as a focus target, which is Psi's container rule taken literally but
  costs a line of layout or a jump.

**2. `export-menu` pattern.**

- A `Menu` whose trigger is a neutral `Button` with `IconDownload` and the label
  "Export", and one `MenuItem` per format ("CSV", "XLSX", "PDF"…). Which
  formats, and whether the control shows at all, is the screen's to say.
- **While a file is made** the trigger is `disabled` and carries
  `aria-busy="true"`; its label does not change.
- **A refusal** shows in an `InlineAlert` (`variant="danger"`) under the
  toolbar row, in the words the server gave. **Decided 2026-12-10
  (question 5):** it has a dismiss button, and the next export clears it too.
  Nothing is downloaded.
- The preset holds `open`, `busy` and `error` and takes
  `onExport(format): Promise<void>`. **Guess:** a promise rather than a pair of
  callbacks, because the consumer's code already looked like that and the
  preset can then own the busy state.
- The content says what the file holds: the rows the filters select and the
  columns the person's settings show, in their order. That is the screen's
  promise to keep, not Psi's.

**3. `column-settings` pattern.**

- A neutral `Button` with `IconColumns` and the label "Columns" opens a
  `Dialog` titled "Columns".
- The dialog lists every column, in the current order, one row each: a
  `Checkbox` labelled with the column's header ("Show Status" as its name), and
  two `IconButton`s, Move up and Move down, named with the header ("Move Status
  up"). The first row's Move up and the last row's Move down are disabled.
- **Buttons, not drag.** Every move is a keyboard stop with a name. Drag would
  need a second, keyboard-only path anyway.
- **After a move, focus stays on the same button of the moved row**, so a
  person can press it again to keep moving. At an edge, where that button
  becomes disabled, focus goes to the row's other move button. **Guess**: the
  consumer did not handle this, and the button they pressed was disabled under
  them.
- Footer: **Default** (ghost) restores every column, shown, in the screen's
  order; **Cancel** (neutral) closes without change; **Apply** (accent) hands
  the layout over and closes. Apply is disabled while every column is hidden.
- The layout is `{ id, visible, width?, pinned? }[]`; this decision uses only
  `id` and `visible` (see "Shared with the table-at-scale work"). Apply hands over `null` when the draft
  equals the default, so a consumer that stores layouts stores nothing and a
  later change to the screen's default reaches the person.
- **Psi does not fit a saved layout to today's columns.** A saved id the screen
  dropped, or a column the screen gained, is the consumer's to resolve; the
  pattern's content says how (drop the unknown ids, append the new ones shown).
  **Decided 2026-12-10 (question 3):** the arithmetic stays out of the package;
  each consumer writes it, and the pattern content describes it.
- `Table` holds no state (D62), so the consumer renders the visible columns in
  the layout's order. The pattern's content says so.

**4. `table-toolbar` pattern.**

```
[ Status = Pending ×] [ Submitted: last 7 days ×] [Clear all]   [⤓ Export ▾] [▥ Columns]
┌ TableContainer ─────────────────────────────────────────────────────────┐
```

- One `Toolbar` above the `TableContainer`: `active-filters`' tags at the start,
  `export-menu` and `column-settings` at the end. Under `filter-form` or
  `filter-toolbar`, which stay where they are.
- The row wraps as every `Toolbar` does. When the tags fill the line, the end
  group drops to its own line and stays at the end.
- An export refusal shows under the row, above the table.
- **Decided 2026-12-10 (question 2): one row** rather than two (tags, then actions). A list screen already
  spends its top on filters; the consumer's version used two rows and the
  second was mostly empty.
- **Guess:** Export before Columns, as the consumer had it.

**5. The end group is the pattern's, not a Toolbar prop.** (Decided by the
owner, 2026-12-10.)

- `table-toolbar` is an outer `Toolbar` holding two `Toolbar`s: the tags, then
  the actions. The actions' `Toolbar` takes
  `style={{ marginInlineStart: "auto" }}`, the same rule `NavBar` and `Dialog`
  use for their end groups, so it sits at the end of the line and stays there
  when it wraps onto a line of its own.
- `Toolbar` does not change. `style` is a pass-through attribute (D143), so the
  pattern validator accepts it; **check that at the first build**, and if it
  refuses, the pattern records it as a gap rather than adding a prop.
- The rule is in the preset, so an agent copies it from there instead of
  inventing a spacer. (This line said the preset is generated from the pattern;
  it is a hand-written module, see "Changes at build time".)

**6. Three icons.** `IconDownload`, `IconColumns` and `IconArrowUp`, from the
same set as the others, with keywords ("export", "download"; "columns",
"column settings"; "up", "move up", "sort ascending").

**Not taken:**

- *A `TableToolbar` component.* Every part already exists and the consumer
  needed different subsets per screen: some lists export and some do not, some
  roles see Export and some do not. A component would grow a prop per subset.
  Revisit after two consumers have used the patterns.
- *Column settings in a `Menu` with checkable items.* Reordering does not fit a
  menu, and a menu closes on each choice.
- *A "Columns" popover rather than a dialog.* Psi has no non-modal popover with
  form content, and Apply/Cancel wants a modal.
- *Export as a `Select`.* A select keeps a value; export is an action.
- *Saved layouts in Psi.* Where a layout is kept (server, local storage) is the
  consumer's.

## Shared with the table-at-scale work

Added 2026-12-10. A trading-desk probe on Psi 0.45.0 asked the same table for
virtual rows, a grid keyboard model, pinned columns, resize and reorder, and a
24 px density. Where that work meets this decision:

- **One column layout, not two.** Column resize and reorder and pinned
  columns are column state too. **Decided 2026-12-10 (question 6):** the layout entry is
  `{ id, visible, width?, pinned? }` from the start, and this decision fills
  only `id` and `visible`. The dialog keeps buttons for reorder; header drag
  and resize come with that work and write the same entries, so a person's saved
  layout survives either path.
- **The patterns do not depend on Psi's Table.** A consumer may run a
  third-party grid on a Psi theme until Psi's Table renders only visible rows. The
  toolbar row, the tags, the export menu and the column dialog sit above any
  grid and hand over data (filters, a format, a layout); applying the layout is
  the grid's job. The pattern content says so.
- **Focus after the last tag** (open question 1) goes to the table's
  container today. Once the Table gets a grid keyboard model, the target
  becomes the grid's active cell, and the preset's `onFocusReturn` changes with
  it.
- **Density.** At a 24 px density the toolbar's buttons and
  tags take size 24 with the rows. **Decided 2026-12-10 (question 7):** the
  patterns take a `size` parameter now (24 | 32 | 40, default 32) rather than
  reading a density context, until it is settled where density lives.
- **Export under live data.** A streaming table's export is the rows at the
  moment Export is chosen, not a file that keeps growing. The content says so.
- **Where a layout is kept.** Shared user preferences (theme, density), once
  Psi has them, are a natural home for saved column layouts in an app with no
  server for them. Still the consumer's; noted so the two are designed together.

None of this changes decisions 1–6; it fixes the layout's shape early and
names where the two pieces of work touch.

## Compatibility

Not breaking. No component changes. Three icons and three patterns are added; no existing pattern changes
its composition. `filter-toolbar`'s and `filter-form`'s intents gain one sentence
pointing to `active-filters`.

## What changes

| File | Change |
| --- | --- |
| `packages/react/patterns/active-filters.json` | New (decision 1) |
| `packages/react/patterns/export-menu.json` | New (decision 2), with `state` (D143) |
| `packages/react/patterns/column-settings.json` | New (decision 3), with `state` |
| `packages/react/patterns/table-toolbar.json` | New (decision 4) |
| `packages/react/patterns/filter-toolbar.json`, `filter-form.json` | One sentence in `intent` pointing to `active-filters` |
| `packages/react/src/icons/` | `IconDownload`, `IconColumns`, `IconArrowUp`, keywords |
| `packages/react/llms.txt`, `README`s, site copy | Pattern count 24 → 28, and anything else `check-docs-drift` names |
| `apps/storybook` | Pattern preset stories for the four patterns; new `vr` baselines from CI's render |
| `apps/site/src/content/updates.ts` | Only at the release that ships it |
| `.changeset/table-toolbar.md` | Minor, react |
| `CLAUDE.md` | The decision range |

## Testing

- **Unit:** each preset renders; `active-filters` renders nothing with no tags
  and shows Clear all from two tags; `export-menu` disables its trigger while
  the promise is pending and shows the refusal text when it rejects;
  `column-settings` disables Apply with every column hidden, hands `null` for
  the default layout, and disables the edge move buttons.
- **Interaction (real browser):** removing the last tag moves focus to the
  table's container; a move keeps focus on the moved row; at an edge focus goes
  to the row's other button; the actions group stays at the end of its line
  after it wraps, in both writing directions.
- **axe** on the four preset stories through the existing gate.
- **Generation eval:** one task that asks for "a table with filters, export and
  column settings" and scores whether the agent reaches for `table-toolbar`.

## Out of scope

The count line and the capped-results warning above a table, filter fields
themselves (they are `filter-form` and `date-range-filter`), per-column sort
(D62), saved views, and column width or pinning.

## Open questions

1. ~~Focus after the last tag goes~~ **Decided 2026-12-10: the table's
   container, plus one polite announcement of the result** (decision 1).
2. ~~One row or two~~ **Decided 2026-12-10: one row** (decision 4).
3. ~~Layout helpers in Psi~~ **Decided 2026-12-10: no; each consumer writes
   them** (decision 3).
4. ~~**`justify` on Toolbar**, or a pattern-only spacer?~~ **Decided
   2026-12-10: the pattern** (decision 5).
5. ~~Export refusal~~ **Decided 2026-12-10: dismissible** (decision 2).
6. ~~Layout shape~~ **Decided 2026-12-10: reserve `width` and `pinned` now.**
7. ~~Density~~ **Decided 2026-12-10: a `size` parameter now.**

## Follow-ups

A `TableToolbar` component, if two consumers
end up wiring the same subset.
