# @handamade/psi-charts

6 chart components for the Psi (Ψ) design system, on visx 4. Colours come from the `--psi-chart-*` tokens, never from props.

- `BarChart` — grouped or stacked, vertical or horizontal.
- `LineChart` — one to six series, a marker shape each, direct labels at the line ends.
- `CandlestickChart` — open, high, low and close for each step of time.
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

- Kinds: `label`, `time`, `money`, `count`, `rate`, `percent`. A column is `psi-react`'s `ValueFormat` with a `key`, so `useFormat` writes a table of your own the same way.
- `money` cells are integer minor units (pence, cents). `currency` (an ISO 4217 code) is required on a money column and is never guessed; a missing one throws.
- `percent` cells are percentage points: `12.5` reads "12.5%".
- `rate` cells are numbers with set `decimals`, such as an exchange rate (4 unless you say).
- `notation: "short"` writes `+5.00m` and `250k`; `"compact"` is the locale's own shorthand. `decimals` is a number or `[least, most]`.
- `time` cells are ISO strings (`YYYY`, `YYYY-MM`, `YYYY-MM-DD`, or a date and time) or milliseconds since 1970. `grain` (`second`, `minute`, `hour`, `day`, `week`, `month` or `year`; a week is its first day) is optional and inferred from the cell when left out. A cell with `Z` or an offset is shown in the column's `timeZone`, then `PsiProvider formats.timeZone`, then UTC. `showTimeZone: true` writes the zone after it: "2 Mar 2026, 14:05 GMT".
- `signed: true` always shows + or − (U+2212); zero carries neither.
- `null` is a missing value: "—" in a table, a gap in a line, no bar. A value that is not finite, or cannot be read, is a gap too and prints "–".
- `locale` is a prop on every component. Unset, it is `PsiProvider formats.locale`, then the runtime's default. Set one of them when you render on a server.
- `PsiProvider words.charts` sets the charts' own words once.
- `formatCell(value, column, locale)` is exported to format the same way beside a chart.

## Rules

- `series` takes 1 to 6 columns, drawn in order as series 1 to 6. More than six warns in development; the extras are drawn muted, never in a reused colour.
- A bar starts at zero. So does a line, except a rate's, whose axis fits its data; `valueRange="zero" | "data"` on `LineChart` decides.
- Rows are evenly spaced. `spacing="time"` puts each at its own time, for a column of days or of times within a day: a night or a weekend without rows is then a gap.
- `closed` leaves out the time you list: one span, `{ from, to }`, or hours of every week. `{ days: [6, 0] }` is every weekend and `{ from: "17:00", to: "08:00" }` every night, on the column's clock. Between hours each cut is marked; between days a weekend takes no room, and Friday stands beside Monday.
- A candle is hollow where the price rose and filled where it fell, in the colours `data-psi-direction` sets. Give `CandlestickChart` at least 4px for each row; with less it draws lines, and says so under 2px. It never joins rows: pass longer steps.
- Series on one axis share a kind and a currency; development builds warn when they do not.
- `other` is a column drawn after the series in `--psi-chart-muted`, labelled "Other". Psi never sums it for you.
- `compare` is a comparison column (such as the previous period), drawn muted and dashed or outlined, with one series only.
- Series are told apart by order, legend, marker shapes and direct labels as well as colour. Muted marks are told apart by position and label, never by hue.
- Up and down always carry a sign or an arrow, never colour alone.
- `BarChart`, `LineChart` and `CandlestickChart` switch between chart and table views (`view`, `defaultView`, `onViewChange`) and read by arrow keys (Home, End and Escape too, and Shift with an arrow for larger steps) through a polite live region. `Stat` is a figure, `ChartTable` is the table, and `Sparkline` is an image (`role="img"`) with a text name.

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
