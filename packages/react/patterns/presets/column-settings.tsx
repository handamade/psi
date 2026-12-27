import { useLayoutEffect, useRef, useState } from "react";
import { Button, Checkbox, Dialog, IconArrowDown, IconArrowUp, IconButton, IconColumns, Stack, Text, Toolbar, type TableColumn } from "@handamade/psi-react";

export interface Column {
  id: string;
  /** The column's header. */
  label: string;
  /** In px, before the person changes it. */
  width?: number;
  /** Pinned, before the person changes anything. */
  pinned?: "start";
}

/** One column of a person's layout, in display order: what `<Table columns>`
 * takes, and what its `onColumnsChange` hands back. Show, hide and move keep its
 * `width` and `pinned`; Default gives it those of `columns`. */
export type ColumnLayout = TableColumn;

export function ColumnSettingsPattern({ columns, layout, onLayoutChange }: {
  /** Every column the screen has, in its default order. */
  columns: Column[];
  /** The person's layout, fitted to `columns`; null for the default. */
  layout: ColumnLayout[] | null;
  /** Null when the person chose the default: store nothing. */
  onLayoutChange: (layout: ColumnLayout[] | null) => void;
}) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<ColumnLayout[]>([]);
  const [moved, setMoved] = useState<{ id: string; by: -1 | 1 } | null>(null);
  const movedRow = useRef<HTMLDivElement>(null);

  const defaults: ColumnLayout[] = columns.map(({ id, width, pinned }) => ({
    id,
    visible: true,
    ...(width !== undefined && { width }),
    ...(pinned && { pinned }),
  }));
  const labelOf = (id: string) => columns.find((c) => c.id === id)?.label ?? id;

  // Keep focus on the button that was pressed. At an edge it is disabled, so
  // the row's other button takes it.
  useLayoutEffect(() => {
    if (!moved) return;
    const [up, down] = movedRow.current?.querySelectorAll("button") ?? [];
    (moved.by < 0 ? [up, down] : [down, up]).find((b) => b && !b.disabled)?.focus();
  }, [moved]);

  const reset = (to: ColumnLayout[]) => {
    setDraft(to);
    setMoved(null);
  };
  const move = (column: ColumnLayout, by: -1 | 1) => {
    const next = draft.filter((c) => c.id !== column.id);
    next.splice(draft.indexOf(column) + by, 0, column);
    setDraft(next);
    setMoved({ id: column.id, by });
  };
  const apply = () => {
    const isDefault =
      draft.length === defaults.length &&
      draft.every((c, i) => {
        const was = defaults[i];
        return was && c.id === was.id && c.visible && c.width === was.width && c.pinned === was.pinned;
      });
    onLayoutChange(isDefault ? null : draft);
    setOpen(false);
  };

  return (
    <>
      <Button
        variant="neutral"
        onClick={() => {
          reset(layout ?? defaults);
          setOpen(true);
        }}
      >
        <IconColumns />
        Columns
      </Button>
      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        width={400}
        title="Columns"
        description="Choose the columns to show and their order. Show at least one."
        footer={
          <>
            <Button variant="ghost" onClick={() => reset(defaults)}>
              Default
            </Button>
            <Button variant="neutral" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button variant="accent" disabled={!draft.some((c) => c.visible)} onClick={apply}>
              Apply
            </Button>
          </>
        }
      >
        <Stack gap={8} role="list">
          {draft.map((column, index) => (
            <Toolbar
              key={column.id}
              ref={column.id === moved?.id ? movedRow : undefined}
              role="listitem"
              style={{ flexWrap: "nowrap" }}
            >
              <Checkbox
                aria-label={`Show ${labelOf(column.id)}`}
                checked={column.visible}
                onChange={(event) =>
                  setDraft(draft.map((c) => (c.id === column.id ? { ...c, visible: event.target.checked } : c)))
                }
              >
                {labelOf(column.id)}
              </Checkbox>
              <Toolbar style={{ flexWrap: "nowrap", marginInlineStart: "auto" }}>
                <IconButton
                  variant="ghost"
                  aria-label={`Move ${labelOf(column.id)} up`}
                  disabled={index === 0}
                  onClick={() => move(column, -1)}
                >
                  <IconArrowUp />
                </IconButton>
                <IconButton
                  variant="ghost"
                  aria-label={`Move ${labelOf(column.id)} down`}
                  disabled={index === draft.length - 1}
                  onClick={() => move(column, 1)}
                >
                  <IconArrowDown />
                </IconButton>
              </Toolbar>
            </Toolbar>
          ))}
        </Stack>
        <Text as="span" role="status" className="psi-sr-only">
          {moved && `${labelOf(moved.id)}, ${draft.findIndex((c) => c.id === moved.id) + 1} of ${draft.length}`}
        </Text>
      </Dialog>
    </>
  );
}
