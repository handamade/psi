---
"@handamade/psi-react": minor
"@handamade/psi-tokens": minor
---

`Split` and `SplitPane` divide a region into two panes the user resizes by pointer or keyboard, with minimum sizes and panes that collapse; nest a `Split` for a third pane. In an `AppShell`, F6 and Shift+F6 now move focus between the header, the sidebar and each pane. (D171)

**Upgrade notes:**

- `AppShell`: the wrappers around the header and the sidebar have `tabindex="-1"`, so a click on an empty part of them focuses them. They are not tab stops.
- `AppShell`: F6 and Shift+F6 move focus between the header, the sidebar and main, so the browser no longer handles those keys. It leaves a key your code has already prevented.
- `AppShell`: the wrapper around the header is `position: relative`, so an absolutely positioned child of the header is placed against it.
