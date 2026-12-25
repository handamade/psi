---
"@handamade/psi-react": patch
---

Psi's behaviour checks now run in Firefox and in Safari's engine as well as in Chrome (D218). Seven faults they found are fixed.

- **A popup in a right-to-left part of a left-to-right page, in Firefox.** `Popover`, `Tooltip`, `Menu`, its submenus, `Combobox` and the calendar of `DatePicker` opened at the far edge of the window, away from what opened them, and so in a left-to-right part of a right-to-left page. They open beside it now.
- **`Popover` and `Menu`: when their trigger closes them in Safari, focus goes back to the trigger**, also inside a `Dialog`. Safari does not focus a button that is pressed, so focus stayed on the dialog around it.
- **A `Textarea` that grows with its text, in a `Field` or with a counter, in Safari**, follows its width too, as when a phone is turned. It kept its height and cut the text until the next letter was typed.
- **A `Table` whose last row goes away, in Firefox**, kept a second line against its frame and square lower corners until something redrew it.
- **A `Dialog` with an app's own native `popover` open inside, in Safari**: one Escape closed both. It closes the popover now, and the next Escape is the dialog's.
- **`Tabs` that scroll** crashed the page in Safari 26's engine when a script read all their styles, as an accessibility checker does.
- **A stack of toasts less than 16px taller than the window, in Safari's engine**, scrolled or not by turns as the window's size changed. It scrolls.

The Focus guide has a new section, "A mouse press in Safari".

**Upgrade notes:**

- `Popover`: in Safari, a press on the trigger that closes the popover puts focus on the trigger when focus was on an element around it, such as a `Dialog`. It stayed on that element.
- `Menu`: the same, also when the press left focus on the page. `onFocusReturn` runs for it.
- `Dialog`: in Safari, `onClose("esc")` and `onCancel` no longer run for an Escape that closes a native `popover` inside.
- `Textarea` with `maxRows`: in Safari, in a `Field` with its label above or with a counter, it gets taller or lower when its width changes.
- `Popover`, `Tooltip`, `Menu`, `Combobox`, `DatePicker`: in Firefox, in a part that reads the other way than the page, the popup's place is set by inline styles, as in browsers without CSS anchors.
