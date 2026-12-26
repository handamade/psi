# Guides (D228)

Date: 2026-12-26. Status: **Implemented** on branch `claude/d228-guides-ffdf0a`. Release: 0.50.0.

Five things the docs did not say, or said wrongly. The owner approved the scope; the defaults
below are this spec's. No component's code changes. D228 was checked free on `main` and every remote branch at spec time.

## What was there

Read on `2b7fa740`.

- No page speaks of a field that shows only for some values of another one.
- `date-range-filter` says "native date inputs, no calendar widget", which D203 kept. Since D210 `DateRangePicker` has quick choices, and its page says to use it.
- The Focus guide has a recipe for a row that leaves with its button, and none for a bar that leaves with a busy one.
- `filter-toolbar` does not say how a "Clear filters" button empties a `NumberInput` or a date field with text it cannot read. `null` is their value already.
- Two changes of `Table` are in no release's notes. The release tags name the versions: a press on a header with an empty `sortKey` called nothing up to
  0.47.0 and calls `onSortChange` since **0.48.0** (D200); an empty `detail` of `TableCaption` rendered an empty `span` up to 0.48.0 and nothing since
  **0.49.0** (D212).

## Decisions

### D228: a guide's recipe is an example that runs, and each says where the focus is

#### 1. A field that depends on another

- In the Forms guide, with an example on the Toolbar page. `filter-form` and `llms.txt` say it in short.
- **Rendered or not**, never disabled or kept as an empty space: a field that is off asks a question the reader cannot answer.
- Right after the field it depends on, so Tab and a screen reader come to it next. The focus stays on the field that was changed.
- *Find* moves along the row by 212px, the toolbar's control width and the gap, or to the next line, and stays on the control line. That is safe while the
  field comes at once, since the reader is in another control. So the guide says not to wait for a request first.
- **The text stays in the app's state**, because arrow keys can pass a value on the way to another. The value is left out of what is sent, and its
  error out of what holds the form back, by the same condition that hides it. A `NumberInput` or a date field reports nothing when it goes, so its problem is
  set to `null` there, or the old message comes back on an empty field.

#### 2. `date-range-filter`

- A `DateRangePicker` in a `Field` with the quick choices Today, Yesterday and Last 7 days. A module (D169), because a quick choice is a function.
- `period` and `onPeriodChange(period, problem)`. The app keeps every period, and narrows the list only when `problem` is `null`. An end that cannot be read is
  `""`, so `null` empties the field from outside (D210). It has a message for every problem, so one with `min`, `max` or `isDateUnavailable` added is right too.
- **Two native fields are still better** on a page that must work before its scripts load, or one used mostly on phones, where the system's own date wheel
  opens. The pattern says so, and what they lack.

#### 3. Focus after a busy button

- To the table's caption, once the bar is gone, and only when the focus was in the bar **at the moment the work is done**, not at the press. In the bar and
  not only on the button: whatever is in it leaves.
- A row chosen while the button was busy keeps the bar, and the focus stays on the button.
- When the work fails, the button stops being busy and the rows stay selected, for another try.
- `bulk-action-bar` points to it.

#### 4. Clearing filters

- Store `""` for a text that cannot be read, and set `null`. The error leaves with it, because `onProblemChange` reports `null`.
- The button stays in the row and is never disabled: it has the focus after the press.
- The filters are set from their last state, `(now) => ({ ...now, … })`. Text typed before hydration is reported by all the fields in one commit, and
  `{ ...filters, … }` kept only the last of them (measured: the amount was lost).

#### 5. The two changes of `Table`

- In the upgrade notes of 0.48.0 and 0.49.0 in `packages/react/CHANGELOG.md`, which is what the MCP's `get upgrade:<version>` reads. The changeset names both too.
- **An empty `sortKey` is meant to sort.** The header has always drawn the button for it, and a button that does nothing was the fault. A key is any
  string. A column that does not sort leaves `sortKey` out.
- The same sentences go into the two props' own docs with D220, which owns `Table/` while this is built.

#### 6. Recipes that cannot drift

- The three recipes are cut from three examples: `toolbar/dependent-field`, `toolbar/clear-filters` and `table/approve-selected`. A test holds the guide's
  lines to the example's, one after another, with a line of "…" where some are left out. The examples are type-checked, and mounted in Storybook under Patterns/Recipes, where `recipes.interaction.spec.ts` tries them.

## Not in this decision

- The density guide, which D225 owns, and the look of the site.
- An announcement that a field has come. It is the next stop, and the reader hears it there.

## Verification

- In a browser, by keyboard and by mouse (`recipes.interaction.spec.ts`): the place, the line and the focus of the dependent field, on a narrow screen too; what
  is sent; clearing, twice in a row; the busy button with the reader still there, gone elsewhere, and with another row chosen; the pattern's list, errors and
  quick choices.
- `vr`: `date-range-filter` changes and three stories are new. Any other changed baseline is a defect.
