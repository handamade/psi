<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/psi-logo-dark.png">
  <img src="docs/assets/psi-logo-light.png" alt="Psi" width="220">
</picture>

# Psi — themeable design system

**Live site:** [psi.kurkin.de](https://psi.kurkin.de) · [Storybook](https://psi.kurkin.de/storybook/)

OKLCH-based design system for web applications, built on four core principles:

1. **OKLCH calculations, not swatch ladders.** Semantic colors are formulas, not hand-picked scales.
2. **Pixel-true scale names.** `psi-gap-8` means 8px; component sizes are numbers (32, 40), never S/M/L.
3. **Component-level tokens.** Every component is independently themeable; derived states live in code, not as separate styles.
4. **Flat variant naming.** `accent`, `accent-subtle`, `neutral` — no primary/secondary hierarchies.

## Workspace

- **packages/tokens** — Formula DSL, token definitions, codegen, CSS + JSON artifacts
- **packages/react** — 96 React 19 components (Button, IconButton, ButtonGroup, Card, CardAction, Panel, Stack, Grid, Text, PageHeading, Toolbar, NavBar, SkipLink, Link, NavTree, NavGroup, NavItem, Breadcrumb, BreadcrumbItem, AppShell, AppShellBanner, Split, SplitPane, AspectRatio, Input, NumberInput, DatePicker, DateRangePicker, Calendar, Select, Combobox, Field, FieldStack, Dialog, Checkbox, CheckboxGroup, Chip, ChipGroup, Divider, Switch, Textarea, RadioGroup, Radio, Tag, StatusTag, StatusGlyph, Tooltip, PointTooltip, Popover, Menu, MenuItem, MenuSubmenu, MenuSeparator, MenuText, MenuRadioGroup, MenuRadioItem, MenuCheckboxItem, Table, TableHead, TableBody, TableRow, TableGroupRow, TableHeaderCell, TableSortMark, TableCell, TableCaption, TableContainer, Pagination, CursorPagination, Toast, ToastRegion, ToastProvider, Announcement, PsiProvider, Tabs, TabList, Tab, TabPanel, TabsBar, SegmentedControl, Segment, DescriptionList, DescriptionItem, Banner, InlineAlert, ScrollRegion, LongList, Skeleton, Spinner, CopyButton, FileInput, FileTrigger, Count, Price, RollingFigure, Meter) + 46 icons
- **packages/charts** — 6 chart components (BarChart, LineChart, CandlestickChart, Sparkline, Stat, ChartTable) on visx 4, in `@handamade/psi-charts`; see [its README](packages/charts/README.md)
- **packages/figma-plugin** — In-repo Figma plugin syncing resolved tokens
- **apps/storybook** — Workbench and generated component documentation
- **apps/site** — Public website: the homepage (the theme console, the surfaces trace and the Canopy showcase), the changelog at `/docs/changelog/`, and the docs at `/docs/` (guides, a page per component, token pages), built with Psi itself

## Quick start

```bash
pnpm install
pnpm build
pnpm test
pnpm dev
```

- `pnpm install` — Install dependencies
- `pnpm build` — Build all packages
- `pnpm test` — Run vitest across the workspace
- `pnpm dev` — Start tokens watcher + Storybook dev server

## Website

The public site (homepage at `/`, docs at `/docs/`, Storybook at `/storybook/`) deploys to
Vercel from this repo:

- `pnpm build:web` — build all packages, then assemble `site-dist/` (site + storybook)
- `pnpm dev:web` — tokens watcher + site (`astro dev`, 5199) + storybook (6006) dev servers
- **Publish an update:** add an entry to `apps/site/src/content/updates.ts`,
  merge to `main` — the Vercel Git integration rebuilds and deploys the site.
- Vercel config lives in `vercel.json` (build command, output `site-dist/`).

## Documentation

- [**Specs**](docs/superpowers/specs/) — one per change, with its numbered decisions; the founding one is [2026-06-12-design-system-design.md](docs/superpowers/specs/2026-06-12-design-system-design.md)
- [**Plans**](docs/superpowers/plans/) — the implementation plan for each spec
- [**@handamade/psi-tokens README**](packages/tokens/README.md) — Token usage and theming
- [**@handamade/psi-react README**](packages/react/README.md) — Component usage and API
- [**@handamade/psi-charts README**](packages/charts/README.md) — Charts, the data shape and the six stylesheets

For AI: see [llms.txt](llms.txt) and per-package llms.txt files for machine-readable artifacts.

## Agent access (MCP)

- **Hosted (no install):** Streamable HTTP at `https://psi.kurkin.de/mcp`
- **Local (stdio):** `npx @handamade/psi-mcp`

Tools: `search(query)` → compact briefs with ids · `get(id)` → the docs page as markdown (`component:Button`, `tokens:color`, `guide:theming`, `token:bgPrimary`, `topic:variants`, or a bare name) · `theme({ color })` → an AA-solved light and dark theme as CSS · `check({ code })` → where JSX uses Psi wrongly.

Generate agent context: `npx @handamade/psi-mcp init` (writes/updates AGENTS.md; add `--claude` for CLAUDE.md too). See [packages/mcp/README.md](packages/mcp/README.md).
