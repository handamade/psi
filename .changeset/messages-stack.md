---
"@handamade/psi-react": minor
---

Toasts stack, and leave (D232).

- **A new toast pushes the older ones back.** Under `ToastProvider`, short news (`neutral` or `success`, with a timer and no action) goes behind the next one like it and shows its edge there. The pile comes forward under the pointer, with keyboard focus, on F8 and at a tap, and the timers wait meanwhile.
- **What needs an answer is never covered:** an error, a warning, a toast with an action, one with no timer. Under a modal dialog, where nobody can open the pile, nothing is.
- **A closed toast leaves** toward its side of the screen, and the others travel into its place. It is out of the page, silent and unclickable at once, as before.
- `<ToastProvider expanded>` shows every toast in full.
- All of it is on the motion tokens `settle`, `move` and `feedback`, and still under `prefers-reduced-motion`.

**Upgrade notes:**

- `ToastProvider`: a `neutral` or `success` toast with a timer and no action is drawn behind a newer one like it, where it stood in full. `expanded` brings the old look back.
- `ToastProvider`, `ToastRegion`: the newest toast is nearest the edge of the screen, where it was farthest from it. The order in the DOM, for a screen reader and for *Tab*, has not changed.
- `ToastProvider`: a tap on the text of a pile holds the timers until a tap on it again or elsewhere.
- `ToastProvider`: a browser test that clicks a button in an older toast hovers the stack first, or another toast covers it.
- `ToastRegion`: for 200ms after a toast is removed, the region has one more child, first in it: `[data-psi-toast-leaving]`, `aria-hidden` and `inert`, with a copy of the toast that carries no `id`, `name` or `data-testid`. A browser test that looks for the text of a closed toast can still find it there: look by role, or wait. There is no copy in jsdom.
- `Toast`: in a region it has `position: relative` and a `transition`, and comes in from the edge of the screen, not from 8px. A `transition` or `translate` of your own on it competes.
- `Toast`: on a screen under 346px wide it is as narrow as the screen allows. It was cut off at the side.
