# A switch that answers the pointer (D240)

Date: 2026-12-28. Status: **Implemented** on branch `claude/d240-switch-hover`. Release: 0.51.0.

D229 made a held `Switch` stretch its thumb 4px toward where it goes, and left movement on hover out. The owner then asked for half of that under the
pointer, tried it on a page beside today's hover, and chose it. Under the pointer an off switch only changed its track's colour, and an on switch nothing at all.

Builds on D122 (hover on the track) and D229 (the spring and the press). D240 was checked free on `main` and every remote branch.

## Decisions

### D240: under the pointer the thumb leans, by half of what it does when held

- **2px toward where it goes**, on and off alike: one `--psi-press-give`, where the held thumb takes two. There is no new token. `0px` turns both off, and a theme's
  own give changes both. The press goes on from 2px to 4px, and the edge the thumb stands on does not move.
- **It leans in on `move`** (200ms, no overshoot), softer than the press, so that a list of switches does not twitch as the pointer crosses it. It goes back on `settle`, as
  whatever is let go does. From 2px the spring passes its place by under 0.1px.
- **Once a person changes it, it is round** until the pointer leaves and comes back. The pointer is still there after a click, and a thumb that landed leaning back the way it came would look
  unfinished. A key counts as a click does. A switch that the app changes under the pointer lands round too, and leans again only if the app changes it back.
- **The whole label counts**, as it does for a press and for the track's colour. Over a link in the label it does not lean, since a press there does not change the switch.
- **A mouse or a pen that hovers, never a finger**, which has no hover: it presses at once.
- Disabled: nothing. Reduced motion: nothing. Right to left: mirrored. Forced colours: the same shape.
- The track's colour (D122) stays as it is.

**How.** CSS alone cannot say "until the pointer comes back". So `pointerenter` writes the state the switch is in on its label, `data-psi-switch-lean="off"` or `"on"`, and the
stylesheet leans the thumb only while the switch is still in that state. A release or a change by hand sets it to `"done"`, and leaving takes it away. No React state and no render.

**Two traps, found in review.** A label whose content is swapped by the click, `{on ? <b>On</b> : <i>Off</i>}`, makes the pointer arrive a second time without having left: `"done"` stays until a real
leave. When the part of the label under the pointer is taken out, no leave ever comes: the stylesheet asks for `:hover` as well.

**A third, found in Firefox.** It can draw a frame between the release and the click, in which the thumb started back from 4px to 2px, by 0.2px. So the lean ends at `pointerup`, not at the change.

**The switch only.** Buttons, chips and cards change colour under the pointer already. If all of them moved, a press would say less.

## Left out

- Movement on hover for any other control.
- A switch of its own for hover apart from the press: `--psi-press-give` covers both until someone needs them apart.

## Checks

- Unit: the attribute for a mouse, a pen and a finger, after a click, a key, a link, swapped content and a leave.
- `switch-motion.interaction.spec.ts` in Chromium, Firefox and WebKit: 2px, then 4px, both directions of writing, both states; round after a click; a link; a part taken out under the pointer; disabled; reduced motion; a give of 0.
- `vr`: no picture may change.
