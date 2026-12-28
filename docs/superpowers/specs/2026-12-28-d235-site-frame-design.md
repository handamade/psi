# The site's frame: a theme that spreads, three names, a crossing (D235)

Date: 2026-12-28. Status: **Implemented**.

Psi's site, the portfolio (kurkin.de) and the lab (lab.kurkin.de) are one person's work and do not link to each other. The owner approved
the scope on 2026-12-28 from a playable mock. The defaults below are this spec's. D235 was free on `main` and every remote branch at spec time.

## What was found

| What | Found |
| --- | --- |
| Every change of mode on the site | goes through one function, `applyMode` in `apps/site/src/theme.ts` |
| A framed example on a docs page, when the mode changes | keeps the old one until a reload |
| Same-document view transitions | run in Chromium 149, WebKit 26.5 and Firefox 162; a browser without them changes at once |
| Cross-document view transitions | same origin only, so not between these three addresses |
| The analytics script kurkin.de loads | posts `location.href` whole, **the part after `#` included** |
| A page the visitor is leaving, after the click | still draws in Chromium and Firefox; **WebKit stops every frame of it at the click** |
| Contrast of a derived brand's dark `fgAccent` on the lab's ground `#0c0a09` | 5.8:1 at worst, over 72 hues × 5 chromas |

## Decisions

### D235: the three sites share a corner, and a change on Psi's site is seen to come from where it was made

#### A theme arrives like light

1. **A change of mode spreads as a circle from the button that was pressed**: the header's colour-mode button (its menu is closed by then),
   the segment pressed in the Menu drawer, and `derive` and `reset` in the theme console. It is a same-document view transition, over `--psi-duration-600`
   with `--psi-ease-soft`. The new colours stand whole in it from the first frame: the page and its controls fade a change of colour over 0.15 to 0.2 s, which made the circle grey.
2. **It changes at once** where the browser has no view transitions, under `prefers-reduced-motion`, and when nobody pressed anything: the
   system's own switch to dark.
3. **The page can be used while it runs.** The browser shows a picture of the page meanwhile, and gives every press to `<html>` (measured in Chromium and WebKit;
   `pointer-events: none` on the picture does not help). So a press or the wheel ends the spread at once, and a plain click is passed to what is under it. A click on the control the
   spread came from, or in its open menu, is passed without ending it: choosing the old mode halfway turns the circle back from where it is. A drag, a middle click and a press inside a framed
   example cannot be passed on: they end the spread and work from the next press, 0.6 s later at most. Keys work throughout. The choice is stored at once.
4. **A framed example follows the page**, painted in the same step as the page. Explore's wall and Canopy have theme controls of their own and
   do not spread: they change a part of the page.

#### The same three names

5. **Portfolio, Psi, Lab** stand last in the header, after the GitHub icon, on every page with a header. Psi has a 2px accent line under it as well as
   full-strength text, so the mark is not colour alone. It links to the home page.
6. **Below 960px they are in the Menu**, with the same mark. Nothing is added at the bottom of the page.

#### The crossing

7. **A plain click on another site's name grows the mark under that name until it covers the page; the next site opens covered, and the cover shrinks
   to the mark under its own name.** Below 960px, where Psi's mark is not on the page, it shrinks to the Menu button.
8. **The click is never held.** The browser goes at once and the cover grows while it fetches; the next page opens fully covered whatever was reached.
9. **Only `transform` moves,** on one flat box, so the compositor draws it while the next page starts its scripts. The next page waits for two calm frames in
   a row, at most half a second, before it uncovers: started in its first layout, most of the movement was lost.
10. **The page comes back** from Back, from Escape, and by itself after 4 s if the next site has not answered. A press on the cover does nothing, so a double click on a name is one click.
11. **Every other way of opening is a plain link:** a modified click, a middle click, a new tab, no JavaScript, less motion, forced colours, **and any click in Safari's engine**, so
    in every browser on an iPhone. There the old page is still until the next one comes, and that one would flash whole in the cover's colour with nothing leading to it.
    Waiting for the cover before going would hold the click for a third of a second. No feature tells the engines apart in this, so the page asks `navigator.vendor`.
12. **The portfolio's name is a plain link until its half exists,** because of the analytics script in the table. One flag in `sites.ts` turns it on.

#### The colour travels

13. **A chosen mode and a brand go in the link to the lab, after `#`,** which a browser sends to no server. Nothing chosen, nothing added. No cookie. They go in
    a new tab too. A brand's name and fonts do not travel: they are free text.
14. **Psi takes no colour from a link.** It reads the cover's colour, for the time of the crossing, and removes the part after `#` before anything else runs.

## The agreement between the three sites

The part after `#` is a list of `name=value`, as in a query: `#theme=dark&hue=260&chroma=calm&radius=4&accent=698eca&from=psi&cover=4e72ac`.

| Name | Values | Check | Says |
| --- | --- | --- | --- |
| `from` | `portfolio`, `psi`, `lab` | one of the other two | a crossing: open covered |
| `cover` | six hex digits, lower case | `/^[0-9a-f]{6}$/` | the cover's colour |
| `theme` | `light`, `dark` | one of the two | the mode the visitor chose |
| `hue` | 0 up to 360, two decimals at most | `/^\d{1,3}(\.\d{1,2})?$/`, and under 360 | the brand, with the next two |
| `chroma` | `muted`, `calm`, `balanced`, `vivid`, `electric` | one of the five | |
| `radius` | `4`, `6`, `8`, `12` | one of the four | |
| `accent` | six hex digits, lower case | as `cover`, **and** at least 4.5:1 on the page's own ground | the brand's accent for a dark page, for a page without Psi's generator |

- **Reading comes first.** The script that reads it is the first in `<head>`, before any analytics, and removes the part after `#` with `history.replaceState`. So a
  reload, a bookmark, Back and an analytics script never see it. A part after `#` with none of these names is left alone: it is an anchor, so no heading on the lab may have one of them as its id. Psi and the portfolio wear no colour, so they look for `from` alone.
- **A value that fails its check is ignored,** alone. `hue`, `chroma` and `radius` count only together. An unknown name is ignored.
- **`from` and `cover` count only together,** and are not used under `prefers-reduced-motion` or `forced-colors`.
- **A value is never put into HTML, a selector or a style as it came,** only after its check.
- **Who sends what.** Psi to the lab: all of it. Every other way: `from` and `cover` only. The portfolio keeps its orange.
- **In Safari's engine** (`navigator.vendor === "Apple Computer, Inc."`) a site sends no `from` and `cover`: 11. The other values travel as elsewhere.
- **The lab may keep a colour for the visit,** in `sessionStorage`, never in a cookie. Coming from Psi replaces it, with nothing if nothing was chosen; coming from the portfolio, which knows no colour, leaves it.
- **The cover** is one flat box over the page. Out: from the 2px mark under the pressed name to the whole window, 350 ms, `cubic-bezier(0.2, 0.6, 0.2, 1)`; the click is not held. In: after two calm
  frames, from the whole window to the 2px mark under the site's own name, 450 ms, `ease-in-out`. On the way out it takes every press and does nothing with it; on the way in it takes none, and a page put back by Back has none.

## The trial

Psi's built site and a stand-in for the lab on a second address, `pnpm try:crossing`, with both halves on both sides. Judged on recorded frames, and by the browser gate.

| Case | Seen |
| --- | --- |
| Chromium, both ways, fast and slow | the cover reaches the whole page, the next one opens covered, no white and no bare frame between them, then it shrinks without a jump |
| Firefox 162, both ways | both halves run; followed by the page's own reports, not by recorded frames |
| WebKit | the next page's half is smooth, the old page's never draws: a plain link (11) |
| A next page that answers at once | the cover is taken over part-way, and the next page starts whole. On this machine the swap can come 20 ms after the click; over a network the cover is most of the page by then |
| Slow: 0.8 s before each file, 100 KB a second | the cover waits whole; the next page uncovers when it is laid out |
| No answer | the page comes back after 4 s, or at Escape |
| Back | the page as it was, no cover |
| New tab, modified click | opens plain, with the colour; this page is not covered |
| JavaScript off; a next site without its half | opens like any link |

**It stays**, in Chromium and Firefox. The spread, measured the same way: 120 frames a second on the front page and on a docs page in Chromium, begun within 30 ms of the press; the Canopy frame takes
a derived theme 0.12 s after the page, 1800 px below the button.

## Left out

- Explore's theme menu and Canopy's do not spread (4).
- A name on the cover, or a sign that the next site is loading. The browser shows that.
- Fetching the next site before the click. It would call another address without being asked.
