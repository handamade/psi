---
"@handamade/psi-mcp": minor
---

The MCP server answers what changed for an app between two releases (D183). `get upgrade:0.46.0` lists what an app can notice after upgrading from 0.46.0 with none of its own code changed: DOM and attributes, focus, names and announcements, sizes and looks, behaviour. `upgrade:0.46.0..0.48.0` ends at a release, and `upgrade:all` returns every release that has notes. The changelogs carry the same list for each change, from 0.46.0 on.

**Upgrade notes:**

- `init`: the block it writes has one more line, with the `upgrade:` id to ask for after the next upgrade.
- `PsiIndex` and the inputs of `buildIndex`: have a required `upgrades` list, so code that builds an index itself must pass one.
