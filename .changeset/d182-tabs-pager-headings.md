---
"@handamade/psi-react": minor
"@handamade/psi-tokens": minor
"@handamade/psi-mcp": patch
---

Tabs that fit any width, pagers that say the new page, copy buttons with a name of their own, and actions beside the page heading. (D182)

- **`Tabs`: a list that does not fit scrolls sideways** in one row instead of wrapping. The selected tab is scrolled into view. An end that hides tabs fades, and an arrow there scrolls to them: `>` while there is more, then `<` back to the start. A list that fits looks as before.
- **`Tabs`: move focus to a tab by its value.** `handleRef` gives your application `focusTab("billing")`, for example to go to the tab that holds an error.
- **`Tabs`: one set inside another keeps its own direction.** A horizontal set in a vertical set's panel used to be drawn as a vertical one.
- **`Pagination` says the new page** after Previous or Next: "Page 3 of 12". `pageMessage` translates it and `announce={false}` turns it off. `CursorPagination` does the same when you pass `page`.
- **`CopyButton` takes a `ref` and an `aria-label`**, which begins with the visible label: "Copy invoice number INV-204" for a button that shows "Copy".
- **`PageHeading` takes `actions`**: the heading and its buttons share one row, and the buttons go under it on a narrow screen.
- **Patterns.** `copyable-id` now asks for the term, the layout and the button's size. The new `copyable-cell` is a table column with a copy button in every row.
- **`SegmentedControl` honours `hidden`**, and one with `overflow="select"` that starts out hidden measures its labels when it is shown.
- Every component that takes a `ref` and keeps one of its own now runs the cleanup that a React 19 callback ref returns.

**Upgrade notes:**

- `TabList`: a horizontal list that does not fit is one row that scrolls. It wrapped onto more rows, so it was taller.
- `Tabs`: a horizontal set has `min-width: 0`, so as a flex or grid item it can be narrower than panel content that cannot shrink. It used to be held open by it. Give it `min-width: auto` through `className` to keep that.
- `TabList`: an element around `Tabs` that sizes to its content, such as a flex or grid item, needs `min-width: 0`, or the list widens it instead of scrolling.
- `TabList`: the `tablist` element sits in a box of its own, which also holds the arrow (`aria-hidden`) and takes your `className`. A selector that expects your class on the `tablist`, the tabs as direct children of your class, or the `tablist` as a direct child of `Tabs` or `TabsBar` no longer matches. `ref` is still the `tablist`. A `justify-content` in your class no longer reaches the tabs; set `justify-content: safe center` on `.your-class > [role="tablist"]`.
- `TabList`: the line under the tabs is an inset shadow on that box, over 1px of padding in the list. It was a `border-bottom`, so your CSS that removes or recolours that border has no effect, and CSS that sets a whole border adds a second line. Set `--psi-tabs-list-border` instead.
- `TabList`: the list clips what sticks out of it, such as a badge placed over a tab's top edge.
- `TabList`: while it overflows, the list has `tabindex="-1"` and a `data-overflow` attribute. `TabList`, `Tab` and `TabsBar` always have `data-orientation`.
- `Tabs`: a horizontal set inside a vertical set's panel is drawn horizontal. It was drawn vertical.
- `SegmentedControl`: `hidden` hides it. The attribute reached the element, but the control stayed visible.
- `Pagination`: it has one more child, a visually hidden live region that says the page reached with Previous or Next. Pass `announce={false}` if your application announces the page already. Under a `PsiProvider` there is no such child: the provider says the line, or hands it to `onAnnounce`.
- Components with a `ref`: a cleanup function returned by your callback ref is now called on removal, and the ref is then not called with `null`. Before, most components ignored the cleanup, and called a ref that had not changed again on every render.
