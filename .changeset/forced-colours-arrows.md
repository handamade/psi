---
"@handamade/psi-react": patch
---

Three small arrows can be seen in forced colours, such as a Windows contrast theme: the separators of a `Breadcrumb`, the arrow of a menu item that opens a submenu, and the arrow of a `NavTree` group whose colour an app had set. They kept the page theme's colour, and nearly vanished when the page's theme was light and the contrast theme dark. They now have the colour of the text beside them.

**Upgrade notes:**

- `Breadcrumb`, `MenuSubmenu`, `NavTree`: in forced colours the arrows have the text's colour, and `--psi-breadcrumb-separator-fg`, `--psi-menu-chevron-fg` and `--psi-nav-tree-chevron-fg` do nothing there.
