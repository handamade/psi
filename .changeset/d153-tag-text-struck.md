---
"@handamade/psi-react": minor
"@handamade/psi-tokens": minor
---

Tag and Text show values that are no longer current (D153).

**Breaking:** a dismissible `Tag`'s button is now named "Remove" followed by the tag's text ("Remove Berlin"), not "Dismiss". A test that finds it by the name "Dismiss" no longer does; pass `dismissLabel="Dismiss"` to keep the old name.

- `struck` on `Tag` and `Text` strikes the text and starts it with a visually hidden "No longer current:", because a line is not announced. `struckLabel` replaces the word, or drops it with `null`.
- `.psi-struck` in `utilities.css` strikes any text; add the meaning in words yourself.
- `Tag` carries `data-psi-tag`, `data-variant`, and `data-subtle` / `data-struck` when set; its dismiss button carries `data-psi-tag-dismiss`. Use these, not class names, in tests and selectors.
- When a tag that holds focus is removed, focus moves to the tag now in its place, else back where it came from. `onFocusReturn` sees, redirects or declines the move.
- The dismiss button's target is 24px; the tag looks the same.
