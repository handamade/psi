# @handamade/psi-mcp

MCP server and agent-context generator for the Psi (Ψ) design system. Documents the system — the 93 React 19 components, 31 composition patterns (D47) that recipe them together with gap-annotated compose trees, every semantic token with its OKLCH derivation formula resolved across all four themes, the 5 chart components of `@handamade/psi-charts` (`get component:LineChart` returns the chart page; `check` validates imports from both packages), and the usage guidance — through four tools that return text and change nothing: none writes your files or calls a model.

## Connect

- **Hosted (no install):** Streamable HTTP at `https://psi.kurkin.de/mcp`
- **Local (stdio):** `npx @handamade/psi-mcp`
- **Protocol:** both speak MCP 2026-07-28 and still answer clients on the 2025 versions. On 2026-07-28 a client may cache the tool list for 24 hours.

Tools: `search(query)` → compact briefs with ids; an empty query gives one row for each kind of page, naming every topic, guide, component, pattern and hook, and a CSS name such as `--psi-bg-primary` finds its token · `get(id)` → the docs page as markdown (`component:Button`, `tokens:color`, `guide:theming`, `token:bgPrimary`, `topic:variants`, `icon:IconTrash`, `icons:all`, `hook:useToast`, `type:TypedTable` for the data every chart takes, `utility:psi-sr-only` for a utility class, `guide:*` and the like for a list of one kind, `upgrade:0.46.0` for what an app can notice after upgrading from that version, or a bare name) · `theme({ color })` → an AA-solved light and dark theme as CSS · `check({ code })` → where JSX uses Psi wrongly, 50 problems at most in one answer.

To serve it over HTTP from your own function, import `createMcpHandler` and `loadIndex` from `@handamade/psi-mcp/http`. That entry does not load the JSX parser until the first `check` (D205).

## Generate agent context (D44)

    npx @handamade/psi-mcp init            # writes/updates AGENTS.md
    npx @handamade/psi-mcp init --claude   # also CLAUDE.md

Content is generated from the same baked index as the MCP tools, inside `<!-- psi:agents:start/end -->` markers — re-run after upgrades; edits outside the markers are preserved.

## How it stays honest

The index is baked at publish time from the sibling packages' generated artifacts (`manifest.json`, `guidance.json`, `resolved/<theme>.json`, per-component docs) and versioned in lockstep with them — the server never answers from prose.
