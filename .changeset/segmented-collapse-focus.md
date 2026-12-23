---
"@handamade/psi-react": patch
---

`SegmentedControl` with `overflow="select"` keeps focus while it is a `Select` and its labels, `size` or `fill` change, or a web font arrives. Focus used to fall to the page's `<body>`. It stays on the `Select`, or moves to the selected segment when the new labels fit. (D170)

**Upgrade notes:** none
