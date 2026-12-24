import { Chip, ChipGroup } from "@handamade/psi-react";

export default function ChipOneAtATime() {
  return (
    <ChipGroup aria-label="Period" defaultValue="week">
      <Chip value="today">Today</Chip>
      <Chip value="week">This week</Chip>
      <Chip value="month">This month</Chip>
    </ChipGroup>
  );
}
