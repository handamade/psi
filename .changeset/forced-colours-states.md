---
"@handamade/psi-react": patch
---

Two states can be told apart in forced colours, such as a Windows contrast theme. A disabled menu item is grey, with its arrow and what it holds; it looked like one that works. The current page in a `NavTree` has its bar, in the system's highlight colour; only its bolder text was left.

**Upgrade notes:**

- `MenuItem`, `MenuCheckboxItem`, `MenuRadioItem`, `MenuSubmenu`: in forced colours a disabled one has the system's `GrayText`, and so has everything in it, whatever colour the app gave it.
- `NavTree`: in forced colours the current page's bar is the system's `Highlight`, and `--psi-nav-tree-indicator` does nothing there. Its place and size are the same.
