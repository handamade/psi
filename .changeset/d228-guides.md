---
"@handamade/psi-react": patch
---

Guides for things the docs did not say (D228).

- The Forms guide has "A field that depends on another": where it stands, what happens to the button beside it, where the focus is, and that its value is not sent. It also shows a "Clear filters" button for fields that hold text they cannot read.
- The Focus guide has "When a busy button leaves with its bar": the focus goes to the table's caption, and only when it was still in the bar.
- The `date-range-filter` pattern is a `DateRangePicker` with quick choices. It was two native date fields, and it says when those are still better.
- `filter-form`, `filter-toolbar` and `bulk-action-bar` say the same in short.
- Three new examples that run: `dependent-field` and `clear-filters` on the Toolbar page, `approve-selected` on the Table page.
- Two changes that no release named are in its upgrade notes now: a press on a header cell with an empty `sortKey` is reported since 0.48.0, and an empty `detail` of `TableCaption` renders no element since 0.49.0. An empty `sortKey` is a key like any other: leave it out for a column that does not sort.

**Upgrade notes:** none
