# Shell behaviour, hooks and docs (D188)

Date: 2026-12-23. Status: **Implemented** on branch `claude/d188-shell-07dbd2`.

Requests about how `AppShell` behaves: a narrow icon-only sidebar, a sidebar that slides over the page on a phone, a phone
page whose first paint is not half sidebar, names a test can find the shell's parts by, and the docs those needed. Several
come from a consumer app's tests. The owner approved the scope and the defaults below.

D188 was checked free on `main` and every remote branch at spec time.

## What was there

1. **A closed sidebar was gone, always** (D88, D142): no icons left behind, and no way to lie over the page.
2. **A narrow window drew the sidebar's column until JavaScript closed it.** At 375px that is 256px of sidebar and 119px of
   page. The app could not say "open when there is room": `sidebarOpen` is a boolean and `true` by default.
3. **Tests found the shell's parts by hashed class or by position.** Under `sidebarMotion="slide"` the closed state was only
   in classes and CSS, so a jsdom test still found the navigation of a closed sidebar, and nothing named the element that scrolls.
4. **Icons had no name in the DOM,** so a test told two apart by comparing drawings.
5. **The back button lost the page's scroll position.** `main` is its own scroller and a browser restores only the window's.
6. **The docs left things out:** the padding tokens take lengths only; the slide's reduced-motion rule lives in `utilities.css`; a closed
   sidebar is `hidden` only under `"instant"`; the timing tokens are a public contract; `sidebarTheme` needs that theme's stylesheet; and
   how a class of the app's own reaches parts inside a sub-theme.

## Decisions

### D188: two sidebar modes, a width-aware default, and hooks on the shell

#### 1. Two props, not two more motions

```tsx
<AppShell sidebarCollapse="rail" sidebarNarrow="overlay" sidebarMotion="slide" … />
```

| Prop | Values | Says |
| --- | --- | --- |
| `sidebarCollapse` | `"hidden"` (default), `"rail"` | what a closed sidebar leaves behind, from `md` (960px) up |
| `sidebarNarrow` | `"column"` (default), `"overlay"` | where an open sidebar goes below `md` |
| `sidebarMotion` | `"instant"` (default), `"slide"` | how it gets there, in either |

D142 expected these as further `sidebarMotion` values. **This decision reopens that:** one app wants the rail on a desktop and the overlay on a
phone, and one prop holds one value. Motion is a separate question: both modes work at once or sliding.

#### 2. The rail

- **A closed sidebar stays as a column of icons,** `--psi-app-shell-rail-width` wide: the sidebar's padding, an entry's padding and
  an icon, 56px by default. The icons keep the column they had, so nothing jumps, and `NavBar brandAlign="sidebar"` still lines up.
- **Names stay.** An entry's text is transparent, not removed, so a screen reader reads the same name. A tooltip shows it on hover and on
  focus, at the inline end. The tooltip is `aria-hidden`: it repeats the name.
- **Groups close.** Their entries are not drawn. Pressing a group opens the sidebar with that group open. A group that holds the
  current page, or the entry it sits under (D96), carries the current mark.
- **An entry needs an icon.** One without shows the start of its text; a development warning names it.
- **Below `md` there is no rail.** A closed sidebar is hidden there, as without the prop.
- **`NavTree` is not edited.** The shell reads its public structure: a leading `aria-hidden` icon, a nested list.

#### 3. The sidebar over the page

- **Below `md`, open, the sidebar lies over the header and `main`** at the inline start, at its own width, and always leaves 48px of the page. A scrim covers the rest.
- **It is modal.** The header, `main` and the skip link are `inert`. Focus moves to the sidebar's first control. Escape, a press on the scrim and
  following a link close it, and focus goes back to the toggle (or to `main`), through `onFocusReturn` as before.
- **Following a link closes it** because in a single-page app nothing else would, and the page the user asked for would stay covered. A click
  that opens a new tab does not.
- **Escape has one job at a time:** an open `Dialog`, `Menu` or tooltip takes it first.
- **The scrim is a button named "Close sidebar",** not a tab stop: a touch screen reader has no Escape. `words.AppShell.closeSidebarLabel` translates it.
- **No `role="dialog"`.** The `NavTree` is already a named landmark, `inert` keeps everything else away, and a second name would be read before it.

#### 4. Asking, and the hook

- **`onSidebarOpenChange(open)`** is how the shell asks: closing the overlay, and opening the rail from a group. It never changes the state
  itself. A development warning says when a mode that needs it has none.
- **`sidebarOpen` left out now means "open when there is room":** open from `md` up, closed below. CSS decides before JavaScript runs, so the first paint is right.
  `true` and `false` do exactly what they did.
- **`useAppShellSidebar()`** holds that state for an app with a toggle: `sidebarOpen`, `onSidebarOpenChange`, `expanded` for the toggle's
  `aria-expanded`, and `toggle`. A hook and not a recipe, because the recipe is a media query store, a server value, a wide choice kept apart from the narrow one, and a
  reset when the window crosses `md`. Without the reset, a window made narrow would open a modal nobody asked for.

#### 5. Hooks in the DOM

| Hook | On |
| --- | --- |
| `data-psi-app-shell` | the root |
| `data-psi-sidebar-state` | the root: `open`, `closed` or `rail` |
| `data-psi-sidebar-motion` | the root: `instant` or `slide` |
| `data-psi-app-shell-banner` | the banner wrapper |
| `data-psi-app-shell-sidebar-scroller` | the element that scrolls: the sidebar, or the wrapper inside it under `slide` |
| `data-psi-icon` | every icon: `IconSimCard` is `sim-card` |

`rail` is a third state because a rail is on the page and in the tab order, and a test for `closed` must be able to trust that it is not.
A closed sliding sidebar is also `inert` once the close ends. Focus has moved to the toggle by then, so nothing is lost.

#### 6. The back button is a recipe

Fifteen lines with the router's key for a history entry. Not a hook: the key is the router's, the code is short, and an app that loads its data late has to
decide itself when to restore.

#### 7. Theming: a class that sets component tokens

The guide shows one class with two rules: geometry set once reaches parts under any sub-theme, and a colour is set where the sub-theme starts,
because a sub-theme declares its colours again (D139).

## Defaults

Both modes are off. The rail is 56px, 52px under compact density. The overlay is the sidebar's own width, the scrim is the one `Dialog` uses, the shadow is a modal's.
Tooltips open after the same 150ms as `Tooltip`. Below `md` means a screen narrower than 960px: paper is
narrower too, and printing must not open, close or move anything.

## What changes for an app that changes nothing

- **Breaking:** an app that never passes `sidebarOpen` has no sidebar below 960px. One that wants it there passes `sidebarOpen`.
- The new attributes, and `inert` on a closed sliding sidebar.

## Not in this change

- `NavTree` and `NavBar` themselves, resizable panes and F6's order. In the rail, a group that is open says `aria-expanded="true"` while its entries are not drawn;
  only `NavGroup` can say otherwise.
- A dialog that is not Psi's, rendered in `main` and opened while the sidebar lies over the page. `main` is `inert`, and the shell steps
  back only for a Psi `Dialog`.
- Tokens that follow a class. `--psi-app-shell-rail-width` is worked out from the two paddings (the entry's is D189's token) and the icon size where the theme is set, so a class
  that changes those sets it too. The guides say so.
- A menu that opens beside a rail group. Pressing it opens the sidebar.

## Verification

- Unit: hooks in every mode, icon names against component names, the state hook, warnings, server HTML.
- Browser: the rail's geometry, names, tooltips and groups; the overlay's focus, Escape, scrim, links and right-to-left; focus return in every mode; the first paint at
  375px with JavaScript off; the back-button recipe.
