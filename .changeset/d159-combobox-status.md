---
"@handamade/psi-react": minor
---

`Combobox`: the loading line shows only while there is no option to show, so a list read from a server no longer moves on every read. An empty list with nothing typed says `noOptionsMessage` ("No options"; your `emptyMessage` when you set only that). `onAnnounce` hands over each line the live region would speak, for an app with its own announcer and `announce={false}`. (D159)

**Breaking:** `loading` no longer shows its line above options already on screen; use `moreMessage` for a line beside them. An empty list with nothing typed now says `noOptionsMessage` ("No options") instead of `emptyMessage` ("No matches"); a custom `emptyMessage` still covers it unless you set `noOptionsMessage` too.
