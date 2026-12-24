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
- `MenuItem` and `Tab` can be links: with `href`, or with your router's link as the only child. They open in a new browser tab and can be copied. A plain press on such a tab only calls `onValueChange`.
- `MenuCheckboxItem` and `MenuRadioItem` take `closeOnSelect={false}`, which keeps the menu open for several settings set in one go.
- `NavGroup`, `Tab` and `TableCaption` take a `count`.
- `TabPanel` takes `lazy`: its content renders from the first selection on.

**Upgrade notes:**

- A `Tab` whose only child is a link (`<Tab value="b"><Link to="/b">B</Link></Tab>`) is now that link, not a button around it, and a plain press no longer follows it: change the address in `onValueChange`.
- A `MenuItem` whose only child is a link is now that link, not a button around it. A press still follows it and still calls `onSelect`.
- A `TabPanel` that holds a field, a link or another control is no longer a Tab stop itself (`tabindex="-1"`): Tab goes from the tab straight to the control.
- In browsers without CSS anchor positioning, a `Menu` with an `-end` or `top-` placement, and any `Menu` in right-to-left, opened at the window's edge. It opens at its trigger.
- A `Menu`'s `placement` follows the reading direction of the part of the page it is in, not of the page. Nothing changes where the two are the same.
