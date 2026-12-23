---
"@handamade/psi-tokens": minor
"@handamade/psi-react": minor
"@handamade/psi-mcp": minor
---

Busy buttons and a progress indicator (D184).

- **`busy` on `Button` and `IconButton`**, for an action in flight, with any `type` and with `href`; `FileTrigger` takes it too. A loader takes the icon's place, or the label's when there is no icon. The button keeps its width, its name, its colours and the focus, and a second press, Enter in the form's field or a click on the link does nothing. A screen reader finds "In progress" as its description. It announces nothing: say the outcome yourself. If you drew a loader and blocked presses by hand, this replaces it.
- **`Spinner`**, for a background task whose length nobody knows: a loader with a text beside it, or a hidden one, on its own, in a sentence or in a `StatusTag`. The text is said to a screen reader once when it appears and when it changes, through the `PsiProvider` or a live region of its own.
- **`words.busy`** on `PsiProvider` translates "In progress" for both.
- Under reduced motion the loader stands still, and its shaded spokes still read as a turn.

- **A link that turns itself off with `aria-disabled` in its own `onClick` opens on that press.** It lost its `href` before the browser followed it, so the press did nothing.
- The `export-menu` and `table-toolbar` patterns use `busy`.

**Upgrade notes:**

- `Button`, `IconButton`: each calls React's `useId`, so generated ids after them on the page shift. A DOM snapshot that holds one changes.
- `Button`, `IconButton`: with `href`, a link that turns `aria-disabled` loses its `href` one task later than before. A link rendered `aria-disabled` has none from the start, as before.
