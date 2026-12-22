---
"@handamade/psi-react": minor
"@handamade/psi-tokens": minor
---

`SegmentedControl` takes `overflow="select"`: when a radio group's labels no longer fit their container, the whole control becomes a `Select` of the same options, value and name, instead of every label truncating, and comes back once they fit. Inside `Tabs` it keeps truncating. The default stays `"truncate"`. (D170)

**Upgrade notes:**

- `SegmentedControl`: ignores a `hidden` attribute. Render it conditionally instead.
