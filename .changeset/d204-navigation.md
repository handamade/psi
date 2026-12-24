---
"@handamade/psi-react": minor
"@handamade/psi-tokens": minor
"@handamade/psi-mcp": minor
---

Finding the way (D204): a path to the current page, menus with submenus, menu items and tabs that are real links, and counts in more places.

```tsx
<Breadcrumb>
  <BreadcrumbItem href="/">Home</BreadcrumbItem>
  <BreadcrumbItem href="/cards">Cards</BreadcrumbItem>
  <BreadcrumbItem current>Card 4021</BreadcrumbItem>
</Breadcrumb>
```

- `Breadcrumb` and `BreadcrumbItem` are new. Without room for the whole path, the levels in the middle go behind a "…" button that opens them as a menu.
- `MenuSubmenu` is new: an item that opens another menu beside it, by pointer, touch or keyboard.
- `MenuItem` and `Tab` can be links: with `href`, or with your router's link as the only child. They open in a new browser tab and can be copied. A plain press on such a tab still only calls `onValueChange`.
- `MenuCheckboxItem` and `MenuRadioItem` take `closeOnSelect`.
- `NavGroup`, `Tab` and `TableCaption` take a `count`.
- `TabPanel` takes `lazy`: its content renders from the first selection on.

**Upgrade notes:**

- Choosing a `MenuCheckboxItem` no longer closes the menu. For the old way, pass `closeOnSelect`.
- A `TabPanel` that holds a field, a link or another control is no longer a Tab stop itself (`tabindex="-1"`): Tab goes from the tab straight to the control.
- A `Menu`'s `placement` follows the reading direction of the part of the page it is in, not of the page. Nothing changes where the two are the same.
