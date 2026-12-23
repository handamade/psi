---
"@handamade/psi-tokens": minor
"@handamade/psi-react": minor
"@handamade/psi-mcp": minor
---

An icon rail, a sidebar over the page on a phone, and names to find the shell's parts by (D188).

- **`sidebarCollapse="rail"` on `AppShell`**: a closed sidebar stays as a 56px column of icons. Each name shows beside its icon on hover and on focus, and a screen reader still reads it. Pressing a group opens the sidebar there.
- **`sidebarNarrow="overlay"`**: in a window narrower than 960px an open sidebar lies over the page. It holds the keyboard, and Escape, a press beside it or a followed link closes it. Focus goes back to the menu button.
- **`useAppShellSidebar()`** keeps the open state for both and for the menu button, and `onSidebarOpenChange` is how the shell asks.
- **Breaking: `sidebarOpen` left out means open from 960px up and closed below.** A phone's first paint no longer has half its width taken by a sidebar. Pass `sidebarOpen` to keep it there.
- **Attributes for tests and CSS**: `data-psi-app-shell`, `data-psi-sidebar-state`, `data-psi-sidebar-motion`, `data-psi-app-shell-banner` and `data-psi-app-shell-sidebar-scroller`, and `data-psi-icon` with its name on every icon.
- **An App frame guide**, with a recipe that makes the back button return to where the page was scrolled. The Theming guide shows a class that sets component tokens and reaches a part in another theme.

**Upgrade notes:**

- `AppShell`: without `sidebarOpen`, the sidebar is closed in a window narrower than 960px. It was open.
- `AppShell`: without `sidebarOpen`, making the window narrower than 960px closes the sidebar. Focus inside it then moves to the toggle or to `main`, and `onFocusReturn` runs.
- `AppShell`: the root, the banners' wrapper and the sidebar's scroller carry new `data-psi-` attributes.
- `AppShell`: with `sidebarMotion="slide"`, a closed sidebar is `inert` once the close ends. A test in jsdom can now see that it is closed.
- Every icon's `<svg>` carries `data-psi-icon`. A DOM snapshot that holds one changes.
