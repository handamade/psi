import { useEffect, useRef, type RefObject } from "react";
import { Button, Tag, Toolbar, useToast } from "@handamade/psi-react";

export interface ActiveFilter {
  id: string;
  /** The filter as a person reads it: "Status = Pending". */
  label: string;
}

/** The filters in force, above the table they narrow. Needs a ToastProvider
 * above it, which speaks the result of a removal. */
export function ActiveFiltersPattern({ filters, onRemove, onClear, results, tableRef }: {
  /** The filters applied, not the ones being edited. */
  filters: ActiveFilter[];
  onRemove: (id: string) => void;
  onClear: () => void;
  /** What the table shows now, in your words: "42 results". Null from the
   * moment a filter changes until the new rows are in. */
  results: string | null;
  /** The table's container, which takes focus when the last tag goes. */
  tableRef: RefObject<HTMLElement | null>;
}) {
  const { announce } = useToast();
  const rowRef = useRef<HTMLDivElement>(null);
  const removed = useRef<{ ids: string[]; cleared: boolean }>({ ids: [], cleared: false });

  // Say what happened once, when the filters are gone and the rows are in.
  useEffect(() => {
    const { ids, cleared } = removed.current;
    if (ids.length === 0 || results === null || filters.some((f) => ids.includes(f.id))) return;
    removed.current = { ids: [], cleared: false };
    announce(`${cleared ? "Filters cleared" : ids.length > 1 ? "Filters removed" : "Filter removed"}. ${results}`);
  }, [announce, filters, results]);

  const remove = (id: string) => {
    removed.current.ids.push(id);
    onRemove(id);
  };
  const clear = () => {
    removed.current = { ids: filters.map((f) => f.id), cleared: true };
    onClear();
    // This button goes with the row.
    tableRef.current?.focus();
  };

  if (filters.length === 0) return null;
  return (
    <Toolbar ref={rowRef} aria-label="Active filters">
      {filters.map((filter) => (
        <Tag
          key={filter.id}
          onDismiss={() => remove(filter.id)}
          onFocusReturn={() => {
            // Tag moves focus to the next tag; after the last, the row is gone.
            if (!rowRef.current) tableRef.current?.focus();
          }}
        >
          {filter.label}
        </Tag>
      ))}
      {filters.length > 1 && (
        <Button variant="ghost" onClick={clear}>
          Clear all
        </Button>
      )}
    </Toolbar>
  );
}
