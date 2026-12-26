# @handamade/psi-react

94 React 19 components consuming @handamade/psi-tokens. Zero runtime dependencies, CSS Modules, full TypeScript support.

Charts (bar, line, sparkline, Stat, ChartTable) live in [`@handamade/psi-charts`](../charts/README.md), not here: this package keeps no runtime dependencies.

## Installation

**Peer dependencies:** `react@^19.0.0`, `react-dom@^19.0.0`, `@handamade/psi-tokens@workspace:*`

**In workspace:** already installed. **External:** install from the private registry.

```bash
pnpm add react react-dom @handamade/psi-tokens
```

## Usage

Import components and their styles:

```tsx
import { Button } from "@handamade/psi-react";
import "@handamade/psi-react/styles";

// Also import token styles in your app root — all four, not three.
// utilities.css is required: .psi-container and the reduced-motion rule
// live there, and omitting it renders a working build subtly wrong.
import "@handamade/psi-tokens/base.css";
import "@handamade/psi-tokens/light.css"; // or dark.css
import "@handamade/psi-tokens/components.css";
import "@handamade/psi-tokens/utilities.css";

export default function App() {
  return <Button size={32} variant="accent">Click me</Button>;
}
```

## App root

Theme CSS never paints the page or sets its font, so your app root does (D107). Theme CSS does declare `color-scheme` (`light` or `dark`, from the theme's base), so date pickers, select lists and scrollbars match the theme (D116). An unlayered `color-scheme` rule of your own, one in a layer declared after `psi.theme`, or an inline style overrides it; one in `@layer psi.base` does not. Put the paint and font rules below in `@layer psi.base`, but do not put `color-scheme` there:

```css
@layer psi.base {
  html, body {
    background: var(--psi-bg-primary);
    color: var(--psi-fg-primary);
  }
  body { margin: 0; font: var(--psi-text-14-20-regular); }
  button, input, select, textarea { font: inherit; }
}
```

Set the font on `body`, never on `html`: Psi's scales are in `rem`, so a font
size on the root element shrinks or grows every control, gap and radius.

Components set their own type, but text you place in a `Panel`, `Dialog`,
`Card` or tab panel inherits the page's, which is the browser's serif until
you set it.

## Cascade

Component styles ship in `@layer psi.components` (D94), so utilities such as
`psi-gap-24` or `psi-fg-secondary` win over a component's own values. The
flip side: **unlayered CSS in your app beats every Psi component rule,
whatever its specificity.** An unlayered reset like `button { padding: 0 }`
will strip a `Button`. Put resets and element rules in a layer below Psi's:

```css
@layer psi.base {
  button { padding: 0; font: inherit; }
}
```

or declare your own layer first:
`@layer reset, psi.base, psi.theme, psi.components, psi.utilities;`.

## Conventions

- **size** is a pixel number: `24 | 32 | 40 | 48` (never `"sm"`, `"md"`, `"lg"`)
- **variant** vocabulary: `accent`, `accent-subtle`, `neutral`, `neutral-subtle`, `ghost`, `danger`, `danger-subtle`, `outline`, and on `Button` `buy` and `sell`
- One accent color per visual group; `danger` on an action is only for a destructive one; on a status it means failed, contradictory or blocking

## Component docs

- [Per-component documentation](./docs/) — Props, theming, examples
- [manifest.json](dist/manifest.json) — Full prop inventory and defaults (for tooling)
- [llms.txt](./llms.txt) — Machine-readable component inventory and rules

## Licence

MIT (see [LICENSE](./LICENSE)). Some icons are copied from Lucide (ISC) and
Feather (MIT); their notices and the icons they cover are in
[THIRD-PARTY-NOTICES.md](./THIRD-PARTY-NOTICES.md).
