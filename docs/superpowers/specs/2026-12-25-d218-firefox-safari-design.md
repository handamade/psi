# Firefox and Safari in the browser checks (D218)

Date: 2026-12-25. Status: **Implemented** on branch `d218-firefox-safari`.

Every browser check ran in Chromium. The behaviour specs now also run in Firefox and
in WebKit, Safari's engine, and the questions earlier decisions left open for those
two are answered. The owner approved the scope; the defaults below are this spec's.

D218 was checked free on `main` and every remote branch at spec time.

## What was there

| | Measured |
| --- | --- |
| Behaviour specs | About 2,800 in `apps/storybook/vr/*.interaction.spec.ts`, in Chromium only. 1,677 of them are three sweeps over every story. |
| Firefox | Does not start on the Mac used, so earlier decisions list it as not checked. |
| A pull request's wait | 7.5 to 10.5 minutes. The slowest job is always one of the four of `vr`, at 7.3 to 10.7 minutes. |
| `serve` | Fetched by `npx` at every browser run, whatever version is newest that day. |

## Decisions

### D218: The behaviour specs run in Chromium, Firefox and WebKit, and a check that does not run says why

#### The run

1. **Behaviour in three browsers, screenshots in one.** `pnpm test:browsers` runs every
   `*.interaction.spec.ts` in Firefox and WebKit. It has a config of its own, because a
   named project in `vr`'s would rename all its baselines.
2. **On a pull request: everything but the sweeps**, in three jobs for each browser, beside
   `vr`. **On `main`: the sweeps**, in one job for each browser. The times on CI's
   4-core runner:

   | | Firefox | WebKit |
   | --- | --- | --- |
   | Everything, one job | 28.7 min | 43.4 min |
   | Without the sweeps, one job | 12.4 min | 20.2 min |
   | Without the sweeps, the slower of two jobs | 6.7 min | 7.4 min |
   | Without the sweeps, the slowest of three jobs | 4.8 min | 6.0 min |
   | The sweeps, one job | 9.9 min | 9.2 min |

   With its setup one of the three takes 5 to 8.5 minutes, one of two up to 10. The slowest
   of `vr` takes 8 to 10 now, so with three a pull request waits as long as before. With the sweeps, at 11
   to 12 minutes, it would wait longer.
3. **The sweeps are not in the required `ci` job.** They run for the newest commit on
   `main`. Nothing stops a release when they are red: whoever cuts it looks at that run.
4. **D167's rule holds**: a diff that reaches no render skips both browsers too.
5. **A spec that fails and passes the second time is named, not hidden.** One repeat, in
   CI only. A fault fails twice.
6. **The accessibility addon's own check is off** in a driven Firefox or WebKit. `vr`
   reads its report in Chromium. The first two rows above are with it, the others without. It also
   crashed WebKit's page on `Tabs` that scroll.
7. **A story is open when it is drawn.** Both browsers call the network idle while
   Storybook is still starting, so specs read an empty page. In their run `page.goto` also
   waits for the story, its fonts and the end of its entrance (`story-test.ts`). No spec
   changes for it, and Chromium's run is as it was.

#### A check that does not run

8. **Four ways to say it**, each the first line of a spec with its reason, in
   `engines.ts`: `chromiumOnly`, `notIn`, `knownFault` and the `SWEEP` tag.
9. **The run prints it**: how many specs ran in Firefox and in WebKit, how many did not, and every
   reason with its specs. A skip without a reason fails the run.
10. **A known fault runs and must fail.** Once it is fixed the run fails until the mark is
    taken away.

#### Faults fixed

11. **Popups in a part that reads the other way than the page, in Firefox.** Firefox 151
    mirrors the place of a popup whose direction is not the page's, for every
    `position-area`. `Popover`, `Tooltip`, `Menu`, its submenus, `Combobox` and `DatePicker`'s calendar opened
    at the window's far edge. There, and only there, the script that places popups in browsers
    without CSS anchors does it.
12. **`Popover` or `Menu` closed by its trigger in Safari** gives focus back to the
    trigger, also in a `Dialog`. Both ask one function, `focusCaughtBy`.
13. **A growing `Textarea` in Safari** follows its width. Where a grid stretches it, as in a
    `Field` with its label above, WebKit kept the old height until the next letter: 94px
    for a text that needs 174px. `height: stretch` cures it, for WebKit and for those two
    places only. In a taller row it fills the row, as in Chromium (234 and 274px in both).
    `fit-content` cures it too, but then nothing fills a taller row, in any browser.
14. **A `Table` whose last row goes away, in Firefox**, kept its header's line and square
    lower corners. Firefox does not look again at `:not(:has(…))` then, but does at a
    `:has()` that comes true, so a rule with one now sets a property nothing reads.
15. **One Escape in Safari** closed an app's own native `popover` inside a `Dialog` and the
    dialog with it: after the key, Safari sends the dialog a `cancel` too. `Dialog` ignores
    that one.
16. **`Tabs` that scroll** crashed WebKit 26.5 when a script read the computed `mask` of
    the list, as axe does. Safari 27 does not crash. The `mask` shorthand cures it, with
    the same picture.
17. **A menu that hangs out of an app's own `AppShell` header** lay under the page in
    Safari, since a change made for the same release. Found here, fixed by D213.
18. **A stack of toasts less than 16px taller than the window**, in WebKit, turned its
    scrolling on and off by turns as the window's size changed: once it scrolls, WebKit
    leaves the padding after the last toast out of `scrollHeight`. It is measured from the
    last toast now.

#### A fault written down

It is a `knownFault` in its two specs, which fail once the fault is gone.

| Component | Browser | What happens | What should |
| --- | --- | --- | --- |
| `Dialog` | WebKit on Linux, not on a Mac | Opened again, or after the window shrinks, a focused field at the end of a long body has 4px under the body's edge. | All of it shows. |

#### `serve`

19. **A pinned dev dependency** (14.2.8) of the site and the Storybook, which run it.

## What was checked, and what was found

"Holds" is a spec that passes in that browser on CI's Linux image, unless it says otherwise.

| Question left open | Firefox 151 | WebKit 26.5 |
| --- | --- | --- |
| `Field` with its label at the side, with a `Checkbox` group and alone (D115) | Holds: labels and controls line up, a group's label is on its first option's line | Holds |
| `Table`'s rounded corners (D126) | Hold, in all four themes | Hold |
| A header without rows (D126) | Fault when the rows go away, fixed | Holds |
| `Table` with live rows (D181) | Holds, controls in cells included | Holds |
| `Banner`, `InlineAlert`, `Toast` (D176) | Hold | Hold |
| `Dialog` (D176), and long ones (D201) | Hold | Escape with a popover inside, fixed. A focused field cut by 4px, above |
| How a `Dialog` leaves (D201) | It is gone at once, and focus, `onClose` and the page are as in Chromium. Neither browser animates `overlay`. | The same |
| `Tabs`, `PageHeading` (D182) | Hold | A crash, fixed |
| Dragging a `Split` (D192) | Holds | Holds |
| `Popover` (D198) | Fault in a part of the other direction, fixed | Focus after a Safari press, fixed |
| The new form parts (D199) | Hold | `Textarea`'s height, fixed |
| Focus after a press on a button in a `Dialog` | The button has it | In Safari the dialog has it: documented |
| `Select` `loading` (D156) | Holds | Holds |
| Forced colours (D197) | Hold. 48 specs do not run: Firefox draws a native control that is off its own way | Safari has no forced colours |
| Printing | Not checked: Playwright prints in Chromium only | Not checked |
| What a screen reader is given | Not checked: Playwright reads the browser's tree in Chromium only | Not checked |

## Playwright's WebKit is not Safari

It is Safari's engine built for Linux. On these points it says nothing about Safari, and
`apps/storybook/vr/README.md` lists them for whoever writes a spec:

- **Focus after a mouse press.** Safari on a Mac does not focus a button; WebKit on Linux
  does. Checked by a probe in the Mac build of WebKit, which does as Safari: after a press
  in a `Dialog` focus is on the dialog. The Focus guide now says so and how to write for it.
  `Button` does not focus itself: every button of every app would then differ from the
  browser's own.
- **Tab** goes past buttons and links in Safari unless its reader turns that on.
- **The version.** Four findings were tried in Safari 27's engine on the Mac as well: the
  `Textarea`, Escape and `AppShell` faults were there, the `Tabs` crash was not.
- **A wheel over a box with `pointer-events: none`**, as the region around toasts, scrolls
  nothing in WebKit on Linux. In the Mac build it does.
- **Undo.** In the Mac build, undo after two steps of a `NumberInput` takes back both at
  once. On Linux it takes back one, as in Chromium.

And in Firefox, **a key from Playwright** acts before React has drawn what the `keydown`
changed. So Enter in a `DatePicker` sent no form, and a digit typed with the mouse button
down went into `NumberInput`'s grouped text. With keys from the system, sent to the same
Firefox on CI, both are right. The two specs are skipped there with that reason.

## Left out

- **Screenshots in Firefox and WebKit.** Each would need baselines of its own, some 1,000
  pictures for each browser, and every visual change would refresh them three times.
- **The sweeps on a pull request**: 11 to 12 minutes, longer than it waits now.
- **A growing `Textarea` straight in an app's own grid**, in Safari: it keeps the fault. Psi
  cannot tell such a grid from one that must not stretch it.
- **A person's checks**: a real phone and touch, a slow computer, a screen reader, Safari
  itself with a person's hand on the mouse, and a native `Select` list that is open when
  its options arrive.
- **A popup that is open while the page under it moves**, in WebKit: it follows, but keeps
  the side it opened on until the window changes size, and then turns one change late. The
  next opening is right.
