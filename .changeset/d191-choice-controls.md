---
"@handamade/psi-react": minor
"@handamade/psi-tokens": minor
"@handamade/psi-mcp": minor
---

Selects, choice controls and right to left (D191). A `Checkbox`, `Radio` or `Switch` label that wraps keeps its mark beside the first line. A `Switch` in error has a danger outline, and its thumb reads on a light accent. A `Field` around a `RadioGroup` or a `SegmentedControl` names and describes it. `Combobox` takes `valueLabels` for preset values in multi-select, its Tags have an edge, and at size 24 both its buttons are 24px targets. `Select` no longer starts at an empty option further down its list while it loads, and `form.reset()` returns to a `defaultValue` that arrived after a pick.

In forced colours the dash, the dot and the `Switch` are visible again. In a right-to-left page the `Select` chevron, the `Switch` thumb and the pagers' chevrons are on the correct side, and the arrow keys of `Tabs` and `SegmentedControl` follow the text.

**Upgrade notes:**

- `Checkbox`, `Radio`, `Switch`: the label is an inline grid. It was an inline flex row. With a wrapped label the mark is beside the first line, not in the middle; a one-line label looks as before, unless it holds something taller than its line of text.
- `Switch`: while on, the thumb is `--psi-switch-thumb-fg-checked` (`--psi-fg-on-accent`). It is dark in a theme with a light accent, such as Ember. An override of `--psi-switch-thumb-bg` now changes the thumb only while the Switch is off.
- `Switch`: with `aria-invalid`, or in a `Field` with an error, the track has a danger outline 3px outside it.
- `Combobox`: a Tag inside it has a 1px neutral edge, inside its own box.
- `Combobox`: disabled while open, it calls `onOpenChange(false)` and stays closed when it is enabled again. The list came back by itself.
- `Combobox`: at size 24 the text has 3px less room, and 7px less with `clearable`.
- `Select`: with `loading`, no `value` and no `defaultValue`, it starts at the first option that can be picked when its empty option is not the first one. It started at the empty one.
- `Select`: after a load, `form.reset()` returns to the `defaultValue` also when the user picked something else before its option arrived.
- `RadioGroup`: in a `Field` that is not a group it has the Field's `id`, `aria-labelledby` and `aria-describedby`. The Field's label replaces its `aria-label`.
- `SegmentedControl`: as a radio group in a `Field` it has the Field's `id`, `aria-labelledby` and `aria-describedby`, and `aria-invalid` and `aria-required` when the Field has an error or is required. The Field's label replaces its `aria-label`. In a group `Field` it takes `aria-invalid` only.
- `Tabs`, `SegmentedControl`: in a right-to-left page Arrow Left moves to the next item and Arrow Right to the previous one.
- `Select`, `Switch`, `Pagination`, `CursorPagination`: in a right-to-left page the chevrons and the thumb are mirrored.
- `.psi-control`: with `aria-disabled="true"` and keyboard focus, its opacity is 0.7, so that the focus ring is visible. It was 0.4.
- Themes: a theme whose accent has less than 3:1 contrast with its page or its secondary background no longer builds, because a `Switch` that is on is told by that fill.
