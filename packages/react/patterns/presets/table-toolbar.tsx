import { type RefObject } from "react";
import { Stack, Toolbar } from "@handamade/psi-react";
import { ActiveFiltersPattern, type ActiveFilter } from "./active-filters.js";
import { ColumnSettingsPattern, type Column, type ColumnLayout } from "./column-settings.js";
import { ExportMenu, ExportRefusal, useExport } from "./export-menu.js";

/** One row between the filters and the table: the filters in force at the
 * start, Export and Columns at the end. Leave out what a screen has no use
 * for. */
export function TableToolbarPattern({
  filters,
  onRemoveFilter,
  onClearFilters,
  results,
  tableRef,
  formats,
  onExport,
  columns,
  layout,
  onLayoutChange,
}: {
  filters: ActiveFilter[];
  onRemoveFilter: (id: string) => void;
  onClearFilters: () => void;
  results: string | null;
  tableRef: RefObject<HTMLElement | null>;
  formats: string[];
  onExport: (format: string) => Promise<void>;
  columns: Column[];
  layout: ColumnLayout[] | null;
  onLayoutChange: (layout: ColumnLayout[] | null) => void;
}) {
  const exporting = useExport(onExport);
  return (
    <Stack gap={8}>
      <Toolbar>
        <ActiveFiltersPattern
          filters={filters}
          onRemove={onRemoveFilter}
          onClear={onClearFilters}
          results={results}
          tableRef={tableRef}
        />
        {/* The auto margin keeps the actions at the end, on a line of their own too. */}
        <Toolbar style={{ marginInlineStart: "auto" }}>
          <ExportMenu formats={formats} exporting={exporting} />
          <ColumnSettingsPattern columns={columns} layout={layout} onLayoutChange={onLayoutChange} />
        </Toolbar>
      </Toolbar>
      <ExportRefusal exporting={exporting} />
    </Stack>
  );
}
