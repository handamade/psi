import { useState } from "react";
import {
  Button,
  Count,
  Field,
  FieldStack,
  IconChevronDown,
  Input,
  Popover,
  Select,
  Stack,
  Toolbar,
} from "@handamade/psi-react";

const none = { payee: "", status: "" };

export default function PopoverFilters() {
  const [open, setOpen] = useState(false);
  const [filters, setFilters] = useState(none);
  const [draft, setDraft] = useState(none);
  const count = Object.values(filters).filter(Boolean).length;
  const apply = (next: typeof none) => {
    setFilters(next);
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
            setDraft(filters);
            setOpen(true);
          }}
        >
          Filters{" "}
          {count > 0 && <Count value={count} label={`${count} in force`} />}
          <IconChevronDown aria-hidden="true" />
        </Button>
      }
    >
      <form
        onSubmit={(event) => {
          event.preventDefault();
          apply(draft);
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
                <option>Pending</option>
                <option>Paid</option>
              </Select>
            </Field>
          </FieldStack>
          <Toolbar>
            <Button type="submit" variant="accent">
              Apply
            </Button>
            <Button type="button" variant="ghost" onClick={() => apply(none)}>
              Clear
            </Button>
          </Toolbar>
        </Stack>
      </form>
    </Popover>
  );
}
