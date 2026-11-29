---
"@handamade/psi-react": patch
---

`Menu` (and `Combobox`) no longer throw a `TypeError` when opened where the browser's Popover API is missing, such as a jsdom test without a polyfill. `NavItem` with `icon` now warns in development when the router link you pass has no children, for example a link that takes its label as `label=` or `title=`. That link would lose the icon or be left with no name; pass the label as the link's children instead.
