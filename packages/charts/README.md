# @handamade/psi-charts

5 chart components for the Psi (Ψ) design system, on visx 4. Colours come from the `--psi-chart-*` tokens, never from props.

- `BarChart` — grouped or stacked, vertical or horizontal.
- `LineChart` — one to six series, a marker shape each, direct labels at the line ends.
- `Sparkline` — one inline line (`x` and `y` columns), `role="img"` named by its endpoints. No table view and no keyboard reading.
- `Stat` — one number, with an optional signed change against a comparison.
- `ChartTable` — the same typed data as a table.

## Install

```bash
npm install @handamade/psi-charts
```

Peers: `@handamade/psi-react`, `@handamade/psi-tokens`, React 19.

## Six stylesheets

A page that draws charts imports six, in this order. Omitting the sixth leaves the charts unstyled; development builds warn once when it is missing.

```ts
import "@handamade/psi-tokens/base.css";
import "@handamade/psi-tokens/light.css"; // one theme css
import "@handamade/psi-tokens/components.css";
import "@handamade/psi-tokens/utilities.css";
import "@handamade/psi-react/styles";
import "@handamade/psi-charts/styles";
```

## Data

Every component takes one typed table. Each column says what it holds, so numbers and dates format themselves.

- Kinds: `label`, `time`, `money`, `count`, `percent`.
- `money` cells are integer minor units (pence, cents). `currency` (an ISO 4217 code) is required on a money column and is never guessed; a missing one throws.
- `percent` cells are percentage points: `12.5` reads "12.5%".
- `time` cells are ISO strings (`YYYY-MM-DD`, `YYYY-MM`, `YYYY`) formatted in UTC. `grain` (`day`, `week`, `month` or `year`; a week is its first day, as `YYYY-MM-DD`) is optional and inferred from the cell when left out.
- `signed: true` always shows + or − (U+2212); zero carries neither.
- `null` is a missing value: "—" in a table, a gap in a line, no bar.
- `locale` is a prop on every component. Unset, it is the runtime's default locale, not a fixed one.
- `formatCell(value, column, locale)` is exported to format the same way beside a chart.

## Rules

- `series` takes 1 to 6 columns, drawn in order as series 1 to 6. More than six warns in development; the extras are drawn muted, never in a reused colour.
- `other` is a column drawn after the series in `--psi-chart-muted`, labelled "Other". Psi never sums it for you.
- `compare` is a comparison column (such as the previous period), drawn muted and dashed or outlined, with one series only.
- Series are told apart by order, legend, marker shapes and direct labels as well as colour. Muted marks are told apart by position and label, never by hue.
- Up and down always carry a sign or an arrow, never colour alone.
- `BarChart` and `LineChart` switch between chart and table views (`view`, `defaultView`, `onViewChange`) and read by arrow keys (Home, End and Escape too) through a polite live region. `Stat` is a figure, `ChartTable` is the table, and `Sparkline` is an image (`role="img"`) with a text name.

## Example

```tsx
import { LineChart, type TypedTable } from "@handamade/psi-charts";

const balances: TypedTable = {
  columns: [
    { key: "month", kind: "time", grain: "month" },
    { key: "current", kind: "money", currency: "GBP" },
    { key: "savings", kind: "money", currency: "GBP" },
  ],
  rows: [
    { month: "2026-09", current: 241090, savings: 1095000 },
    { month: "2026-10", current: 197630, savings: 1120000 },
    { month: "2026-11", current: 226410, savings: 1145000 },
  ],
};

<LineChart
  data={balances}
  label="Account balances"
  x="month"
  series={["current", "savings"]}
  labels={{ current: "Current account", savings: "Savings" }}
  locale="en-GB"
/>;
```

Full props: `dist/manifest.json`. Per-component docs: `docs/<Name>.md`.
