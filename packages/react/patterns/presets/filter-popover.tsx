import { useState } from "react";
import { Button, Count, Field, FieldStack, IconChevronDown, Input, Popover, Select, Stack, Toolbar } from "@handamade/psi-react";

/** The filters of one list. An empty string is a filter that is not set. */
export interface ListFilters {
  payee: string;
  status: string;
}

const NONE: ListFilters = { payee: "", status: "" };

export function FilterPopoverPattern({ filters, statuses, onApply }: {
  /** The filters in force, not the ones being edited. */
  filters: ListFilters;
  statuses: string[];
  onApply: (filters: ListFilters) => void;
}) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(filters);
  const count = Object.values(filters).filter(Boolean).length;

  const apply = (next: ListFilters) => {
    onApply(next);
    setOpen(false);
  };

  return (
    <Popover
      open={open}
      onClose={() => setOpen(false)}
      width={320}
      aria-label="Filters"
      trigger={
        <Button
          variant="neutral"
          onClick={() => {
            // What was typed and not applied last time is gone.
            setDraft(filters);
            setOpen(true);
          }}
        >
          Filters{" "}
          {count > 0 && <Count value={count} label={`${count} in force`} />}
          <IconChevronDown />
        </Button>
      }
    >
      <form
        onSubmit={(event) => {
          event.preventDefault();
          apply({ ...draft, payee: draft.payee.trim() });
        }}
      >
        <Stack gap={16}>
          <FieldStack gap={16}>
            <Field label="Payee">
              <Input value={draft.payee} onChange={(event) => setDraft({ ...draft, payee: event.target.value })} />
            </Field>
            <Field label="Status">
              <Select value={draft.status} onChange={(event) => setDraft({ ...draft, status: event.target.value })}>
                <option value="">Any</option>
                {statuses.map((status) => (
                  <option key={status}>{status}</option>
                ))}
              </Select>
            </Field>
          </FieldStack>
          <Toolbar>
            <Button type="submit" variant="accent">
              Apply
            </Button>
            <Button type="button" variant="ghost" onClick={() => apply(NONE)}>
              Clear
            </Button>
          </Toolbar>
        </Stack>
      </form>
    </Popover>
  );
}
