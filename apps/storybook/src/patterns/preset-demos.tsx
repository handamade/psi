import { useRef, useState } from "react";
import type { ReactNode, Ref } from "react";
import {
  Stack,
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableContainer,
  TableHead,
  TableHeaderCell,
  TableRow,
  ToastProvider,
  type DateRange,
} from "../../../../packages/react/src/index.js";
import { ActiveFiltersPattern, type ActiveFilter } from "../../../../packages/react/patterns/presets/active-filters.js";
import { AppShellPattern } from "../../../../packages/react/patterns/presets/app-shell.js";
import { ColumnSettingsPattern, type ColumnLayout } from "../../../../packages/react/patterns/presets/column-settings.js";
import { DateRangeFilterPattern } from "../../../../packages/react/patterns/presets/date-range-filter.js";
import { ExportMenuPattern } from "../../../../packages/react/patterns/presets/export-menu.js";
import { FilterPopoverPattern } from "../../../../packages/react/patterns/presets/filter-popover.js";
import { TableToolbarPattern } from "../../../../packages/react/patterns/presets/table-toolbar.js";

/** One screen for each hand-written preset (D169), named by the pattern's id
 * in PascalCase. `emit-pattern-stories.ts` mounts them, so a new preset module
 * without a demo here does not typecheck. */

const FILTERS: ActiveFilter[] = [
  { id: "status", label: "Status = Pending" },
  { id: "currency", label: "Currency = EUR" },
  { id: "created", label: "Created after 1 Nov 2026" },
];

const COLUMNS = [
  { id: "date", label: "Date" },
  { id: "payee", label: "Payee" },
  { id: "status", label: "Status" },
  { id: "currency", label: "Currency" },
  { id: "amount", label: "Amount" },
];

const ROWS: Record<string, string>[] = [
  { id: "t1", date: "2026-11-05", payee: "Acme Corp", status: "Pending", currency: "EUR", amount: "1,240.00" },
  { id: "t2", date: "2026-11-06", payee: "Globex", status: "Pending", currency: "EUR", amount: "98.50" },
  { id: "t3", date: "2026-11-07", payee: "Initech", status: "Pending", currency: "EUR", amount: "12,004.25" },
];

/** A stand-in for a server: a CSV takes a moment, an XLSX is there at once,
 * and a PDF is refused. */
const exportFile = async (format: string) => {
  if (format !== "XLSX") await new Promise((resolve) => setTimeout(resolve, 600));
  if (format === "PDF") throw new Error("Too many rows to export. Narrow the filter.");
};

/** Filters whose rows take a moment to arrive, as they do from a server. */
function useFilters(initial: ActiveFilter[]) {
  const [filters, setFilters] = useState(initial);
  const [loading, setLoading] = useState(false);
  const change = (next: ActiveFilter[]) => {
    setFilters(next);
    setLoading(true);
    setTimeout(() => setLoading(false), 250);
  };
  return {
    filters,
    results: loading ? null : `${3 + (FILTERS.length - filters.length) * 13} results`,
    remove: (id: string) => change(filters.filter((f) => f.id !== id)),
    clear: () => change([]),
  };
}

function Payments({ layout, rows = ROWS, containerRef }: { layout?: ColumnLayout[] | null; rows?: typeof ROWS; containerRef?: Ref<HTMLDivElement> }) {
  const columns: ColumnLayout[] = layout ?? COLUMNS.map((c) => ({ id: c.id, visible: true }));
  const shown = columns.filter((c) => c.visible);
  return (
    <TableContainer ref={containerRef}>
      <Table columns={columns}>
        <TableCaption>Payments</TableCaption>
        <TableHead>
          <TableRow>
            {shown.map(({ id }) => (
              <TableHeaderCell key={id} numeric={id === "amount"}>
                {COLUMNS.find((c) => c.id === id)!.label}
              </TableHeaderCell>
            ))}
          </TableRow>
        </TableHead>
        <TableBody>
          {rows.map((row) => (
            <TableRow key={row.id}>
              {shown.map(({ id }) => (
                <TableCell key={id} numeric={id === "amount"}>
                  {row[id]}
                </TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </TableContainer>
  );
}

const Screen = ({ children }: { children: ReactNode }) => (
  <ToastProvider>
    <Stack gap={12}>{children}</Stack>
  </ToastProvider>
);

export function ActiveFilters() {
  const { filters, results, remove, clear } = useFilters(FILTERS);
  const tableRef = useRef<HTMLDivElement>(null);
  return (
    <Screen>
      <ActiveFiltersPattern filters={filters} onRemove={remove} onClear={clear} results={results} tableRef={tableRef} />
      <Payments containerRef={tableRef} />
    </Screen>
  );
}

export function ExportMenu() {
  return (
    <Screen>
      <ExportMenuPattern formats={["CSV", "XLSX", "PDF"]} onExport={exportFile} />
      <Payments />
    </Screen>
  );
}

export function ColumnSettings() {
  const [layout, setLayout] = useState<ColumnLayout[] | null>(null);
  return (
    <Screen>
      <div>
        <ColumnSettingsPattern columns={COLUMNS} layout={layout} onLayoutChange={setLayout} />
      </div>
      <Payments layout={layout} />
    </Screen>
  );
}

export function DateRangeFilter() {
  const [period, setPeriod] = useState<DateRange>({ start: "2026-11-06", end: null });
  // The period in force: what the field holds, but for one with a problem.
  const [applied, setApplied] = useState(period);
  const rows = ROWS.filter(({ date }) => (!applied.start || date >= applied.start) && (!applied.end || date <= applied.end));
  return (
    <Screen>
      <DateRangeFilterPattern
        period={period}
        onPeriodChange={(next, problem) => {
          setPeriod(next);
          if (problem === null) setApplied(next);
        }}
      />
      <Payments rows={rows} />
    </Screen>
  );
}

export function FilterPopover() {
  const [filters, setFilters] = useState({ payee: "", status: "Pending" });
  return (
    <Screen>
      <div>
        <FilterPopoverPattern filters={filters} statuses={["Pending", "Paid"]} onApply={setFilters} />
      </div>
      <Payments />
    </Screen>
  );
}

export function TableToolbar() {
  const { filters, results, remove, clear } = useFilters(FILTERS);
  const [layout, setLayout] = useState<ColumnLayout[] | null>(null);
  const tableRef = useRef<HTMLDivElement>(null);
  return (
    <Screen>
      <TableToolbarPattern
        filters={filters}
        onRemoveFilter={remove}
        onClearFilters={clear}
        results={results}
        tableRef={tableRef}
        formats={["CSV", "XLSX", "PDF"]}
        onExport={exportFile}
        columns={COLUMNS}
        layout={layout}
        onLayoutChange={setLayout}
      />
      <Payments layout={layout} containerRef={tableRef} />
    </Screen>
  );
}

export function AppShell() {
  return <AppShellPattern />;
}
