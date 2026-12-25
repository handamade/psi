---
"@handamade/psi-react": minor
"@handamade/psi-tokens": minor
---

Combo box and choices (D211).

- `Combobox`: `group` on an option draws the options that share it under one heading, in the order the groups first appear. Options without one come first. The heading's colour is `--psi-combobox-group-fg`.
- `Combobox`: `autoHighlight={false}` leaves the highlight to the user. Typing highlights nothing, and in an open list Enter with nothing highlighted picks nothing and does not submit.
- `Combobox`: `onInputChange` gets a second argument, the reason: `"typed"`, `"picked"`, `"reverted"`, `"cleared"` or `"set"`. The type is `ComboboxInputChangeReason`.
- `Combobox`: a disabled one no longer submits its value, and `form` reaches the inputs it submits through.
- `Combobox` and `RadioGroup`: a form's reset brings the starting value back.
- `Menu` and `Combobox`: in a browser without CSS anchor positioning, the list opens above when there is no room below, and stays inside the window at its side, as `Popover` does.
- `Combobox`: the list takes its corner from the reading direction of its own part of the page, not the page's.
- `Tab`: a focused tab that is a router's link keeps the focus when it is disabled or enabled.
- `Switch`: `description`, a line under the label, as on `Checkbox` and `Radio`. Its colour is `--psi-switch-description-fg`.
- `Radio`: without a visible label it answers to a press in 24 by 24px, and takes its name from `aria-label` or `aria-labelledby`, which were dropped.
- `Select`: `--psi-select-placeholder`, which nothing read, now gives "Loading…" its colour.

**Upgrade notes:**

- `Combobox`: a disabled one is no longer in the submitted form. For a value that is fixed and still sent, use `readOnly`.
- `Combobox`: `form` puts its value in the form it names. It was in none, or in the form around it.
- `Combobox`: a form's reset brings `defaultValue` back, calls `onValueChange` when the value changed, gives up an unfinished edit and closes the list. Before, a reset changed nothing.
- `Combobox` and `RadioGroup`: React resets a `<form action={fn}>` after the action succeeds, so an uncontrolled one goes back to its `defaultValue` there too.
- `Combobox`: options that already carry a `group` field get headings and a new order, and one that is no string no longer compiles. Leave the field out of the objects you pass.
- `Combobox`: a development build warns when two options have the same `value`.
- `RadioGroup`: a form's reset calls `onValueChange` with `defaultValue` when the choice changed. Without a `defaultValue` it goes back to none chosen and calls nothing.
- `Combobox`: `onInputChange` is called with two arguments. A function you pass by its name, such as one with an optional second parameter of its own, now gets the reason there.
- `Combobox`: in a part of the page that reads the other way than the page, the list hangs from the other corner.
- `Menu` and `Combobox`: without CSS anchor positioning, the list may open above, or moved along to stay in the window.
- `Radio`: without a label, a press up to 8px before its circle and 4px above or below it chooses it. It takes no more room.
- `Radio`: an `aria-label` or `aria-labelledby` you already pass now names it. It was dropped.
- `Tab`: one that is a router's link takes the focus back, without scrolling, when `disabled` changes while it has it.
- `Select`: an app that sets `--psi-select-placeholder` sees it on "Loading…".
