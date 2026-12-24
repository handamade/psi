# Navigation: Breadcrumb, submenus, links in menus and tabs, counts (D204)

Date: 2026-12-24. Status: **Implemented** on branch `claude/d204-navigation-c74e1f`.

The path to the current page, menus that open menus, menu items and tabs that are
real links, a count where a name has one, and two costs of `TabPanel` removed.
The owner approved the scope; the defaults below are this spec's.

D204 was checked free on `main` and every remote branch at spec time. It builds
on D198's popup layer.

## What was there

- No breadcrumb. `NavTree` says where a page sits only while the tree shows it.
- `Menu` had actions, and since D193 (0.47.0) checkbox and radio items. Choosing
  either closed the menu. Every item was a `<button>`, also one that only goes to a
  page: no new browser tab, no address to copy.
- `Tab` was a `<button>` too, also where the app keeps the tab in the address.
- `NavItem` takes a `count` (D124); a group's button, a tab and a caption did not.
- Every `TabPanel` was a Tab stop, also one that begins with a field. Every panel's
  content mounted at once, so a table in a hidden panel polled.
- `Menu`'s corners read the page's direction, not that of the part it stands in.

## Decisions

### D204: links by `NavItem`'s rule; a link in a widget keeps the browser's own ways to open it; submenus are menus on the same popup layer; the path shortens from the middle

#### 1. A link inside a part

The rule `NavItem` has (D88, D93): `href` renders the anchor; without it, the only
child is your router's link, which Psi clones to add what the part needs. Shared by
`BreadcrumbItem`, `MenuItem` and `Tab`.

A `MenuItem` and a `Tab` already take any child, so a child counts as a link when it
has an `href` or a `to`. A `MenuItem` without `onSelect` takes any single element as
one, because it can be nothing else. An anchor that ends up inside a button warns in
development.

**A press that opens the link elsewhere is the browser's**: with Ctrl, Cmd, Shift or
Alt, or the middle button. Nothing in this page changes: no callback runs, the menu
stays open, the tab stays selected.

#### 2. `MenuItem` as a link

- `<MenuItem href>` (with `target` and `rel`, as `Button`), or a router's link as the
  child. An `<a role="menuitem">`.
- A plain press calls `onSelect`, now optional, reports `"item-select"` and lets the
  link go where it goes. Enter is the browser's; Space presses it too, as on every
  other item.
- `disabled`: an anchor without an `href`, so no press of any kind opens it.

#### 3. `Tab` as a link

- `<Tab value href>`, or a router's link as the child. An `<a role="tab">`.
- **A plain press does not follow the link. It calls `onValueChange`, as on every tab**,
  and the app changes the address there, as it does now. The arrow keys select too, and
  they press nothing, so `onValueChange` has to be able to do it alone; following the
  link as well would put two entries in the history. The link is what a new tab, a
  copied address and a page without its script use.
- This holds for a router's link because routers leave a prevented press alone.
- Space selects. `disabled`: an anchor without an `href`.

#### 4. `MenuSubmenu`

```tsx
<MenuSubmenu label="Move to">
  <MenuItem onSelect={…}>Inbox</MenuItem>
</MenuSubmenu>
```

`label`, `disabled`, `children`; the ref goes to its item. Any depth.

- **It opens and closes by itself.** `Menu` is controlled because the app owns its
  trigger; a submenu's state is nobody's business but the menu's. One is open per level,
  and all close with the menu.
- **An item in it closes everything**, through the menu's own `"item-select"`.
- **Keyboard**, after the ARIA authoring guidance: Arrow Right, Enter or Space opens it
  on its first item; Arrow Left or Escape closes it and returns to its item. In
  right-to-left the arrows swap. Tab leaves the whole menu (`"tab"`). Up, Down, Home,
  End and letters stay in the level that has focus.
- **Pointer.** Resting on the item for 100ms opens it, and focus stays where it is. A
  press opens it at once. Moving to another item closes it, unless the pointer is on its
  way into the submenu: inside the triangle between where it left the item and the
  submenu's near edge it has 300ms to arrive. On touch, a press opens and another closes.
- **Place.** `usePopupPlacement` and `useAnchoredPopup` (`"manual"`, inside the menu's
  own `"auto"`), at side `"end"`, its first item level with the item it belongs to. No
  room there: the other side, then up instead of down, then under or over its item. That
  last is a phone: the item stays in view, and a press on it or Escape goes back.
- `usePopupPlacement` gains `alignStart`: at a side, start level with the anchor rather
  than centred on it. Only the script for browsers without CSS anchors reads it.
- The item has `aria-haspopup="menu"`, `aria-expanded` and `aria-controls`, and names the
  submenu. Its chevron is hidden from assistive tech and turns round in right-to-left.

#### 5. What closes the menu

- **Checkbox and radio items still close the menu when chosen.** D193 shipped and
  documented that in 0.47.0, and it stands. The addition is `closeOnSelect` on both,
  `true` by default: `false` keeps the menu open and focus on the item, for several
  settings that a reader sets in one go.

#### 6. `Breadcrumb` and `BreadcrumbItem`

```tsx
<Breadcrumb>
  <BreadcrumbItem href="/">Home</BreadcrumbItem>
  <BreadcrumbItem><Link to="/cards">Cards</Link></BreadcrumbItem>
  <BreadcrumbItem current>Card 4021</BreadcrumbItem>
</Breadcrumb>
```

- `<nav aria-label="Breadcrumb"><ol>`. `current` sets `aria-current="page"`: on the link,
  or on the text when the item is none. An item that is not a link and not current is
  plain text, for a level without a page.
- **No room: levels go from the middle.** The second level goes first, then the next; the
  first one goes last, when the current page would have under 120px. They move into a
  "…" button at their place, which opens a `Menu` with the same links. When only
  the button and the current page are left and still too long, that page's name is cut
  with an ellipsis.
- **All levels stay in the page's markup**, the moved ones `hidden`. Without a script, and
  where nothing has a size (jsdom), the whole path shows and wraps.
- It measures its own width, so it works in a header, a panel or a flex row.
- Focus on a level that goes moves to the button; focus on a button that goes, to the
  first level that came back.
- Words (`PsiProvider`): `Breadcrumb: { "aria-label", moreLabel(hidden) }`, "Breadcrumb"
  and "Show 3 more levels".
- Tokens `--psi-breadcrumb-*`: `fg`, `fg-hover`, `fg-current`, `separator-fg`,
  `focus-ring`, `font`, `gap`. Compact: 12/16 text and a smaller gap. A row is never
  lower than 24px.

#### 7. Counts

`count` on `NavGroup`, `Tab` and `TableCaption`: a `<Count>` after the text, as on
`NavItem`. Its spoken text joins the name of the button, the tab or the table. A group
shows it open or closed; pass it only while closed to say what is hidden. A `Count`
written as a child keeps working.

#### 8. `TabPanel`

- **A Tab stop only while nothing in it is one** (the ARIA guidance). It is looked at
  again when the content changes. The panel stays focusable by code (`tabIndex={-1}`).
- **`lazy`**: the panel's element is there from the start, so `aria-controls` has its
  target; the content comes with the first selection and stays mounted. Off by default.

#### 9. `Menu`'s corners

`position-area` with the `self-` keywords, as `Popover` (D198): a corner follows the
direction of the part of the page it is in.

Below the anchor floor the script pinned one edge and left the other unset, where the
browser's own `inset: 0` for a popover won: every corner but `bottom-start` in
left-to-right opened at the window's edge. The unset edges are `auto` now.

## Not in this decision

- A menu bar; opening a menu from the right mouse button.
- A panel that unmounts when it is left. `lazy` keeps form values, which D67 chose.
- `Combobox`'s list still reads the page's direction for its corner.
- A count on `Segment`; an icon on `BreadcrumbItem`.

- Known limit: a focused `Tab` or `MenuItem` whose child is a router's link is drawn as
  another element once it is `disabled`. A menu takes focus back; a tab loses it. With
  `href` the element stays.

## Verification

- Unit: each part's roles, names, keys and callbacks; the link rule against a router-like
  link; the pure geometry (the path's fit, the pointer's triangle, the aligned side).
- In a browser: new-tab presses, the diagonal path, both reading directions, a phone's
  width, below the anchor floor, Escape in a `Dialog`, Tab out of a submenu, the path at
  several widths, forced colours.
- `vr`: new stories in light and ember. Menus keep their pictures.
