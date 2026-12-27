---
"@handamade/psi-tokens": minor
"@handamade/psi-react": minor
---

Small faults left from 0.50.0 (D239).

- **`Tabs`**: a list keeps its tab stop when the disabled tab that had it goes away, or is a router's link that comes back to life. The *Tab* key passed such a list by until the selection moved.
- **`Tabs`**: `--psi-tabs-gap` is the space between two tabs, 4px as before.

**Upgrade notes:**

- `Tabs`: a list whose disabled tab held the tab stop gives it back to the selected tab when that tab goes away or turns into a link again. It had none.
