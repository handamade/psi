---
"@handamade/psi-react": minor
"@handamade/psi-tokens": minor
---

`Split` and `SplitPane` divide a region into two panes the user resizes by pointer or keyboard, with minimum sizes and panes that collapse; nest a `Split` for a third pane. In an `AppShell`, F6 and Shift+F6 now move focus between the header, the sidebar and each pane. (D171)

`AppShell`'s header and sidebar wrappers now take `tabIndex={-1}`, so F6 can focus them; they are still not tab stops.
