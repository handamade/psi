import { useState } from "react";
import { Chip, ChipGroup, Count, Stack, Text } from "@handamade/psi-react";

const invoices = [
  { id: 1, customer: "North Ltd", status: "open" },
  { id: 2, customer: "Fern & Co", status: "paid" },
  { id: 3, customer: "Hill Farm", status: "late" },
  { id: 4, customer: "Lake House", status: "open" },
];
const statuses = [
  { value: "open", label: "Open" },
  { value: "paid", label: "Paid" },
  { value: "late", label: "Late" },
];

export default function ChipFilters() {
  const [chosen, setChosen] = useState<string[]>(["open"]);
  const shown = invoices.filter((i) => chosen.length === 0 || chosen.includes(i.status));
  return (
    <Stack>
      <ChipGroup aria-label="Status" multiple value={chosen} onValueChange={setChosen}>
        {statuses.map((s) => (
          <Chip key={s.value} value={s.value} count={<Count value={invoices.filter((i) => i.status === s.value).length} />}>
            {s.label}
          </Chip>
        ))}
      </ChipGroup>
      <Text>{shown.map((i) => i.customer).join(", ")}</Text>
    </Stack>
  );
}
