---
"@handamade/psi-react": minor
---

Toasts that wait for the reader (D190)

**Toasts**

- A `danger` toast and a toast with an action stay until they are dismissed. Every toast has a dismiss button.
- `show({ duration })` sets the time of one toast, and `null` means no timer. `ToastProvider` takes `null` too, and has a new `dangerDuration`.
- `show({ key })` merges a burst: the toast with that key is replaced where it stands, and its timer starts again.
- `limit` pushes out only toasts that would leave by themselves, so an error is never lost to a later toast.
- The pointer and keyboard focus pause the timers each by itself. A tap on a toast's text, or a toast dismissed with the mouse, no longer leaves them paused for good.
- A stack of four or more scrolls when the window cannot hold it, and a new toast is brought into view unless the pointer or keyboard focus is in the stack.

**Alignment**

- `Dialog closeLabel`: the text button ends in line with the content.
- `Toast`: a filled action at the end, with no dismiss button after it, ends at the padding.

**Announcements**

- While another library's native modal is open over a Psi `Dialog`, Psi's lines are spoken inside that modal. They were lost.

**Upgrade notes:**

- `ToastProvider`: `danger` toasts and toasts with an action no longer leave by themselves. They left after 5 and 10 seconds. `<ToastProvider actionDuration={10000} dangerDuration={5000}>` brings the old times back.
- `useToast`: a toast stays after its action is pressed, unless the handler calls `dismiss(id)`. The timer used to clear it.
- `ToastProvider`: `limit` can be exceeded by toasts that stay. A test that counts toasts after several errors finds them all.
- `ToastProvider`: only keyboard focus (what the browser draws a focus ring for) pauses the timers. Focus from a mouse click or a tap on a toast did too. In jsdom, a test needs a key event for that.
- `ToastProvider`, `Toast`: an `action` that renders nothing, such as `false`, is no action. It left an empty box, and the toast stayed 10 seconds.
- `ToastProvider`: a duration of `Infinity`, or one longer than a browser can time (about 24 days), means no timer. The toast used to leave at once.
- `ToastRegion`: from the fourth toast, and in a window up to 480px high, the region is at most as high as the window and scrolls, and it clips the toasts' shadows at its edge.
- `ToastRegion`: on a phone the padding counts in the width, so a wide toast is up to 32px narrower and no longer runs off the edge.
- `Toast`: a filled action with no dismiss button after it sits 12px further out.
- `Dialog`: the `closeLabel` button sits up to 12px further out, and at the end, not the start, when there is no title.
- `Dialog`, with `PsiProvider` or toasts: once a line is spoken over it in another library's native modal, a hidden `<div>` of Psi's stands at the end of that modal, until the next line elsewhere or until Psi's dialog closes.
