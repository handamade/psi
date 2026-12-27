---
"@handamade/psi-react": minor
---

A `Combobox` for thousands of options (D226).

- **`Combobox` takes `manyOptions`**, for a list of more than about 500. Only the options in view are drawn, so 5,000 of them open
  about seven times as fast and answer to a letter ten times as fast. Typing goes over the whole list, the picked option is in view when it opens, and a
  screen reader hears each option's place among all of them. It works with `renderOption`, `multiple`, options that load, and in a `Dialog`.
- With it every option has one height, and the list one width, however far it is scrolled. Options with a `group` are all drawn, as before.
- **A `Combobox` leaves the keys of an input method alone.** Enter that confirms a Japanese, Chinese or Korean word picked the highlighted
  option, and Escape closed the list. Now those keys do nothing in the list, and an app's `onKeyDown` still hears them.

**Upgrade notes:**

- `Combobox`: Enter and Escape pick nothing and leave the list open while the user composes a word with an input method. Its other keys wait too.
