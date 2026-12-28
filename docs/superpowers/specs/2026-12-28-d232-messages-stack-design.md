# Messages that stack, and leave (D232)

Date: 2026-12-28. Status: **Implemented** on branch `claude/nervous-euclid-8df67e`. Release: 0.51.0.

A new toast pushes the older ones back, and a closed one leaves instead of vanishing. The scope and the look are approved; the defaults below
are this spec's. D232 was checked free on `main` and every remote branch.

Builds on D64 and D65 (the region and the queue), D136 (focus), D180 (speech), D190 (timers, the limit, what waits), D207 (a tall stack) and D229 (`settle`).

## What was there

1. **A closed toast was gone in one frame,** and those around it jumped into its place.
2. **The newest toast was farthest from the edge of the screen.** D64 says the opposite, in its spec, in `ToastRegion`'s notes and in the stylesheet's own comment
   ("newest-nearest-the-edge"); the direction in the CSS was the wrong way round. Nobody can put the newest in front of a pile while it stands at the far end of the open one.

## Decisions

### D232: a pile of short news, and an exit

#### 1. What goes into the pile

**Only a toast that would soon leave by itself:** from `ToastProvider`, `neutral` or `success`, with a timer, with no action, in the polite half.

- An error, a warning, a toast with an action and one with no timer always show in full. That is D190's "toasts that stay are all shown", so nothing there changes.
- **A toast goes behind one that was shown after it.** One updated in place with `key` is the latest news again, so it comes out from behind and stands in full until something newer comes.
- **Nothing is passed over.** A toast that shows in full ends the pile, and those behind it start one of their own, so the order on the screen is always the order in the page.
- **Not in a `ToastRegion` composed by hand.** Psi does not know there which toasts will leave, so none is covered. They move and leave as the others do.
- **`<ToastProvider expanded>` turns the pile off.** Every toast shows in full, as before.

#### 2. How the pile looks

The newest is in front, at the edge of the screen. Each one behind shows 8px of its edge and is 5% smaller than the one before it. From the third behind on, none shows. All in one
half are equally wide already. One that is taller than the front one is cut off behind it, so its text does not stick out.

#### 3. How the pile opens

- **The pointer over it, or keyboard focus in it,** as the timers pause (D190), and it closes when they go. The one in front does not move, so nothing moves from under the pointer.
  The space between open toasts counts as the stack, so a pointer on its way up does not close it. Over an iframe the page loses sight of the pointer there, so the pile closes after 400ms.
- **A toast alone that has the pointer or focus** is not covered by the next one either: the two are a pile that is open.
- **F8** (D207) opens it: focus is then on the stack itself.
- **By touch, a tap on a message.** It stays open until a tap on it again or anywhere else. **The timers wait meanwhile.** A finger does not hover, so without that a message would leave while it is
  read. A tap on a single toast holds nothing, as D190 decided.
- **Under a modal dialog nobody can reach the stack, so nothing is behind anything.** It closes to a pile again when the dialog does. Another library's native `<dialog>` counts, where the browser reports that it opened (`toggle`).
- **A tap inside an iframe** closes the pile where the window loses its focus to the iframe, or the finger is reported over it (Firefox). WebKit reports nothing for a finger there: the pile then waits for the next tap on the page.
- Timers and the limit are as they were. The pile does not give a covered toast more time; the pointer, the keyboard and a tap do.

#### 4. The order

The newest is nearest the edge in every placement, within its half. The order in the page, for a screen reader and for *Tab*, is as before: the oldest first.
At the bottom, *Tab* now goes down the screen, where it went up.

#### 5. A closed toast leaves

- **It is gone at once** for the app, for a screen reader, for focus and for a pointer: React removes it when it always did, and `onDismiss`, the focus hand-over (D136) and `[data-psi-toast]` do not wait.
- **What leaves is a picture of it:** a copy in the region, `aria-hidden` and `inert`, with no `id`, `name` or test id, for the 200ms of `move`. It goes 64px toward its own side of the screen and fades.
  One that was behind others only fades.
- **What it does not copy:** iframes, media and objects, and an app's custom elements, which would start again; an empty box holds their place. In a hidden tab there is no picture.
- **It starts where the toast was drawn,** also when that was still on its way.
- **No copy in a test DOM without animations** (jsdom), so unit tests see what they saw. A browser test that looks for the *text* of a closed toast the moment it closes can still find the copy: look by role, or wait.

#### 6. The movement

- **In:** from beyond the edge, on `settle`, with the fade on `feedback`. In a stack that scrolls it comes from 8px, or the scrollbar would flash.
- **On a screen under 346px wide** a toast is as narrow as the screen allows. Its 280px were measured without its padding, so a 320px phone cut it off.
- **To a new place:** `translate` and `scale` on `settle`. Out: `move`.
- **Someone who changes their mind** is met halfway: each movement starts from where the toast is drawn at that moment.
- **Reduced motion:** the pile is there and opens, each in one step; nothing travels, and no copy is made.
- **Right to left:** the exit goes to the toast's own side, which is mirrored.
- A theme changes all of it through `motion-settle-*` and `motion-move-*`.

**How.** The toasts stay in the page's normal layout. One behind has a negative margin of its own height, so nothing is wrapped or moved in the DOM: that would mount it again and have it read out twice.
After each change `Toast/stack.ts` compares where each toast was drawn with where it is now, puts it back with `translate`, and lets CSS bring it over.

**A stack that fits does not scroll.** Since D190 four toasts, or a low window, made the region a scroller by CSS alone. A covered long toast reaches past the edge and would give it something to scroll to, so `data-psi-fits` turns that off once the layout is known to fit.
**Focus goes by where a toast will be.** The browser scrolls to where a focused toast is drawn. One still on its way, and out of view at its end, goes there at once.

## Left out

- Swiping a toast away. A count of the hidden ones. A pile in a region composed by hand.
- At the bottom, news alone stands 24px from the edge and not 16: the empty half for errors keeps its gap. It was so before; closing it would move every toast.
- A new toast that comes while the pointer is on the stack moves the others by its height, as one that went over the limit did before.

## Checks

- Unit: what piles; `expanded`; a key; a tap; the timers; no copy in jsdom.
- `toast-stack.interaction.spec.ts` in Chromium, Firefox and WebKit: places, the ways to open, focus and clicks at the moment of closing, several at once, heights, a phone's width, right to left, all placements, reduced motion, a dialog.
- `vr`: `Toast / In region` changes its order. No other picture may change.
- On a busy page (a table of 16,000 cells, the processor slowed four times, Chromium): no task over 50ms. The slowest frame is 16 to 33ms when a toast comes and 17ms when one leaves, against 9ms and 9ms before, with one 34ms frame for the first toast.
