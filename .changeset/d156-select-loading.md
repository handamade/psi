---
"@handamade/psi-react": minor
"@handamade/psi-tokens": minor
---

`Select` says when its options are loading (D156).

- `loading` shows "Loading…" in the closed control while the value's option isn't there yet, or while there is nothing to choose. The control stays enabled and focusable.
- The value is kept meanwhile, for `value` and `defaultValue`: a form submits it, and its option is selected when it arrives. A `defaultValue` is held only when `loading` is true on the first render; without that, a `defaultValue` whose option arrives later is lost.
- On a refetch, keep passing the last options: the value, or an "All" with an empty value, keeps showing.
- `loadingMessage` and `loadedMessage` translate the two messages; a polite live region says them while the select has focus. `announce={false}` removes it.
- New token: `--psi-select-status-fg`.
