# Combo box and choices: groups, a highlight the user moves, and forms that reset (D211)

Date: 2026-12-25. Status: **Implemented** on branch `claude/d211-combobox-choices-7c7119`.

Requests and known faults about `Combobox`, `RadioGroup`, `Radio`, `Switch`, `Select`, `Tab` and the corner where `Menu` and
`Combobox` open. The owner approved the scope on 2026-12-25; the defaults below are this spec's. D211 was checked free on
`main` and every remote branch at spec time.

## What was there

Read on `bd2aba2b`.

1. **`Combobox` always highlights an option itself:** the first one on typing, and the first one again when the highlighted
   one leaves the list. *Enter* then picks what the user never chose.
2. **`onInputChange` does not say why the text changed.** A caller that reads options as the user types also reads by the
   label of each option picked.
3. **`Combobox` options are one flat list.** D130 left groups for later.
4. **A disabled `Combobox` submits its value,** which no native control does, and its hidden inputs are not given the `form`
   attribute, so one placed outside its form submits nothing.
5. **A form's reset leaves `Combobox` as it is,** and puts a `RadioGroup`'s radios back without telling the group: the two
   disagree until the next press.
6. **`Menu` and `Combobox` run out of the window in a browser without CSS anchors.** `usePopupPlacement` flips and slides at a
   corner since D198, but only when asked with `fit`, and only `Popover` asked.
7. **`Combobox`'s list takes its corner from the page's reading direction.** `Menu` and `Popover` take it from their own part.
8. **A focused `Tab` that is a router's link loses focus when it is disabled.** The link is replaced by an `<a>` with no
   address, which is another element.
9. **`Switch` has no `description`,** and a `Radio` with no visible label is a 16 by 16px target.
10. **`--psi-select-placeholder` is read by nothing.**

One request was already met: **a line that says there are more options than the list shows.** `moreMessage` has drawn one
since D130, after the listbox and outside it, and the input's `aria-describedby` has named it since D134. Nothing was added.

## Decisions

### D211: an app can leave the highlight to the user, and a reset and a disabled state mean what they mean elsewhere

#### 1. `Combobox`: `autoHighlight`

- `true` by default, which is what it did. With `false` nothing is highlighted on typing, and nothing takes the place of a
  highlighted option that leaves the list.
- An option the user moved to stays highlighted while it is in the list, wherever a new read puts it. A list that grows at its
  end does not lose the user's place. Typing clears it: with `multiple`, an option just picked would otherwise be taken back by
  the next *Enter*.
- The arrow keys, *Page Up*, *Page Down* and the pointer highlight as before, and so does opening the list with an arrow key
  or the chevron: the user asked for it.
- ***Enter* in an open list with nothing highlighted never picks and never submits.** In single-select it closes the list and
  settles the text, as leaving the field does: the picked label comes back, and emptied text clears the value (D134). With
  `multiple` it does nothing, and the text stays to be corrected. This is what *Enter* already did in the rare case that
  nothing was highlighted, so there is one rule and no second prop.

#### 2. `Combobox`: a reason for `onInputChange`

- A second argument, `ComboboxInputChangeReason`:
  - `"typed"`: the user edited the text, an edit that empties it included.
  - `"picked"`: an option was picked. The text is its label, or empty with `multiple`.
  - `"reverted"`: an unfinished edit was given up, by *Escape*, *Enter*, leaving the field, or turning the field off.
  - `"cleared"`: the clear button, or *Escape* on the search text with `multiple`.
  - `"set"`: the value or its label changed from outside, or the form was reset, and the text followed.
- `"set"` was not asked for. Without it a value that the app sets would be reported as one of the other four, and adding a
  fifth later would break a `switch` that lists them all.
- A caller that reads by the text reads by it for `"typed"` and by no text for the rest.
- The pause before a read stays the caller's.

#### 3. `Combobox`: groups

- **`group?: string` on `ComboboxOption`,** the heading the option stands under. Not a second shape with nested options: the
  list stays flat for `filter`, for a server's rows and for the types an app has now.
- Options of one group are drawn together, in the order the groups first appear, so a later page of results may add to an
  earlier group. Options without a group come first, because after a group they would look like part of it.
- A group whose options are all filtered out goes with its heading. The default filter reads the option's label and not the
  group's; a `filter` function gets the option, its `group` included.
- Each group is a `role="group"` named by its heading. The heading is no option: the arrow keys and the result count pass it
  by. Moving up to the first option of a group with the keys brings the heading into view as well. The pointer does not: the
  list would move under it.
- Each option has its own `value`, also under another heading. A development build warns when two share one, because the
  highlight and the value could not tell them apart, and React is silent when they have different parents.
- The heading is 12/16 medium in `--psi-combobox-group-fg`, `fgSecondary` by default, held at 4.5 on the popup. Measured:
  5.38 in light, 7.69 in dark, 8.33 in ember and 5.55 in acme.
- Templates for an option and drawing only the rows in view stay out.

#### 4. Forms

- A disabled `Combobox` submits nothing, and `form` reaches its hidden inputs, as in `NumberInput` and the date pickers.
- **Reset brings back the starting value** of an uncontrolled `Combobox` and `RadioGroup`, and `onValueChange` reports it when
  it changed, as `CheckboxGroup` does. A controlled one keeps the app's value and shows it. A `Combobox` drops an unfinished
  edit and closes its list.
- A `RadioGroup` with no `defaultValue` goes back to none chosen and reports nothing: `onValueChange` takes a `string`, and
  "none" is not one. Widening the type would stop apps from compiling.

#### 5. Where the lists open

- `Menu` and `Combobox` flip and slide at a corner without CSS anchors, as `Popover` does. All three do now, so the `fit`
  option of `usePopupPlacement` and the path without it are gone. The hook is internal.
- `Combobox`'s list takes its corner from its own part of the page.

#### 6. `Tab`

- The element is still replaced: a router's link cannot be told to drop its address. The tab hands its focus from the old
  element to the new one, in both directions. A link that merges refs of its own and drops the cleanup, as React Router's does,
  is covered.

#### 7. `Switch` and `Radio`

- `description` on `Switch` is `Checkbox`'s (D199): a 12/16 line under the label, in `--psi-switch-description-fg`, that is
  the switch's description and not part of its name. A press on it toggles the switch. Measured on the page: 5.15 in light,
  8.07 in dark, 8.47 in ember and 5.32 in acme.
- A `Radio` with neither a label nor a description answers to a press in 24 by 24px: its 16px circle, 4px above and below it
  and 8px before it. It takes no room, as on `Checkbox`.
- **`Radio` takes `aria-label` and `aria-labelledby`.** It dropped both without a word, so a radio with no label of its own had
  no name. The browser test of the target found it.

#### 8. `--psi-select-placeholder`

- The closed `Select` has one text that stands in for a value: "Loading…", in `--psi-select-status-fg`. That token now takes
  its colour from `--psi-select-placeholder`. Both were `fgSecondary`, so no pixel changes.
- It is not given to an empty option such as "Choose a city": that one is drawn in the text colour today, and the change would
  show in every app.

## Not in this decision

- A `prefix` on `NumberInput`, which D210 builds.
- Speaking `moreMessage`. It is described and not announced; an app says it through `resultsLabel`, or on its own.

## Verification

- Unit: each prop, each reason, the group's roles and order, submit and reset, the focus of a disabled tab.
- In a browser: the corner with and without CSS anchors in both directions, at the window's edges; the heading in view; the
  radio's target by pointer; a real reset; axe.
- The pictures: groups and `Switch` descriptions, in all four themes and both densities.
