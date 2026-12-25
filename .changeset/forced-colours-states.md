---
"@handamade/psi-react": patch
---

Two states can be told apart in forced colours, such as a Windows contrast theme. A disabled menu item is grey, with its arrow and what it holds; it looked like one that works. The current page in a `NavTree` has its bar, in the system's highlight colour and at least 3px wide; only its bolder text was left.

**Upgrade notes:**

- `MenuItem`, `MenuCheckboxItem`, `MenuRadioItem`, `MenuSubmenu`: in forced colours a disabled one has the system's `GrayText`, and so has everything in it, whatever colour the app gave it.
- `NavTree`: in forced colours the current page's bar is the system's `Highlight`, and `--psi-nav-tree-indicator` does nothing there. It is 3px wide at least, so a thinner `--psi-nav-tree-indicator-width` counts as 3px there, and a wider one stays. On a guide line it stays centred on the line.
- `AppShell`: in forced colours the bar of a group in an icon rail is 3px wide at least too.
