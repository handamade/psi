import { useState } from "react";
import { Button, DatePicker, Field, Input, NumberInput, Stack, Text, Toolbar } from "@handamade/psi-react";

const NONE = { search: "", amount: null as string | null, due: null as string | null };

export default function ToolbarClearFilters() {
  const [filters, setFilters] = useState(NONE);
  const [amountProblem, setAmountProblem] = useState(false);
  const [dueProblem, setDueProblem] = useState(false);

  return (
    <Stack gap={16}>
      <Toolbar aria-label="Filters" style={{ alignItems: "flex-start" }}>
        <Input
          type="search"
          aria-label="Search payouts"
          placeholder="Search payouts"
          value={filters.search}
          onChange={(event) => setFilters((now) => ({ ...now, search: event.target.value }))}
        />
        <Field error={amountProblem && "Enter a number, 0 or more."}>
          <NumberInput
            aria-label="Smallest amount"
            placeholder="Smallest amount"
            min={0}
            value={filters.amount}
            onValueChange={(amount, problem) => setFilters((now) => ({ ...now, amount: problem === "unreadable" ? "" : amount }))}
            onProblemChange={(problem) => setAmountProblem(problem !== null)}
          />
        </Field>
        <Field error={dueProblem && "Enter a real date."}>
          <DatePicker
            aria-label="Due by"
            locale="en-GB"
            value={filters.due}
            onValueChange={(due, problem) => setFilters((now) => ({ ...now, due: problem === "unreadable" ? "" : due }))}
            onProblemChange={(problem) => setDueProblem(problem !== null)}
          />
        </Field>
        <Button variant="ghost" onClick={() => setFilters(NONE)}>
          Clear filters
        </Button>
      </Toolbar>
      <Text tone="secondary">
        Smallest amount: {filters.amount || "any"}. Due by: {filters.due || "any day"}.
      </Text>
    </Stack>
  );
}
