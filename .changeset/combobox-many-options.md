---
"@handamade/psi-react": minor
---

A `Combobox` for thousands of options (D226).

- **`Combobox` takes `manyOptions`**, for a list of more than about 500. Only the options in view are drawn, so 5,000 of them open and
  answer to a letter about ten times as fast. Typing goes over the whole list, the picked option is in view when it opens, and a
  screen reader hears each option's place among all of them. It works with `renderOption`, `multiple`, options that load, and in a `Dialog`.
- With it every option has one height, and the list one width, however far it is scrolled. Options with a `group` are all drawn, as before.

**Upgrade notes:** none
