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
  /** What the table shows now, in your words: "42 results". Null while new
   * rows load: set it in the same update as the filters, not in an effect,
   * or the old count is spoken. */
  results: string | null;
  /** The table's container, which takes focus when the last tag goes. Keep it
   * mounted while rows load; a skeleton or an empty state goes inside it. */
  tableRef: RefObject<HTMLElement | null>;
}) {
  const { announce } = useToast();
  const rowRef = useRef<HTMLDivElement>(null);
  const asked = useRef({ ids: new Set<string>(), all: false });

  // Say what happened once, when the filters are gone and the rows are in. A
  // filter that is still here was not removed, so nothing is said of it.
  useEffect(() => {
    const { ids, all } = asked.current;
    const gone = [...ids].filter((id) => !filters.some((f) => f.id === id));
    if (gone.length === 0 || results === null) return;
    asked.current = { ids: new Set([...ids].filter((id) => !gone.includes(id))), all: false };
    const what = all && filters.length === 0 ? "Filters cleared" : gone.length > 1 ? "Filters removed" : "Filter removed";
    announce(`${what}. ${results}`);
  }, [announce, filters, results]);

  const remove = (id: string) => {
    asked.current.ids.add(id);
    onRemove(id);
  };
  const clear = () => {
    asked.current = { ids: new Set(filters.map((f) => f.id)), all: true };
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
