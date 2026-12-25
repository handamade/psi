import type { Meta, StoryObj } from "@storybook/react-vite";
import { Count } from "../Count/Count.js";
import { Field } from "../Field/Field.js";
import { Stack } from "../Stack/Stack.js";
import { Chip } from "./Chip.js";
import { ChipGroup } from "./ChipGroup.js";

const meta: Meta<typeof Chip> = {
  title: "Components/Chip",
  component: Chip,
};
export default meta;
type Story = StoryObj<typeof Chip>;

const statuses = (
  <>
    <Chip value="open" count={<Count value={12} />}>Open</Chip>
    <Chip value="paid">Paid</Chip>
    <Chip value="late">Late</Chip>
  </>
);

/** D206: several at once, one at a time, and in a Field that names them. */
export const Groups: Story = {
  render: () => (
    <Stack>
      <ChipGroup aria-label="Status" multiple defaultValue={["open", "late"]}>{statuses}</ChipGroup>
      <ChipGroup aria-label="Period" defaultValue="week">
        <Chip value="today">Today</Chip>
        <Chip value="week">This week</Chip>
      </ChipGroup>
      <Field label="Status" description="Pick any.">
        <ChipGroup multiple>{statuses}</ChipGroup>
      </Field>
    </Stack>
  ),
};

export const Sizes: Story = {
  render: () => (
    <Stack>
      {([24, 32, 40, 48] as const).map((size) => (
        <ChipGroup key={size} aria-label={`Size ${size}`} size={size} multiple defaultValue={["on"]}>
          <Chip value="on">Size {size}</Chip>
          <Chip value="off">Size {size}</Chip>
        </ChipGroup>
      ))}
    </Stack>
  ),
};

export const Disabled: Story = {
  render: () => (
    <ChipGroup aria-label="Status" multiple defaultValue={["on", "held"]}>
      <Chip value="on" disabled>Off and on</Chip>
      <Chip value="off" disabled>Off</Chip>
      <Chip value="held" aria-disabled>Held</Chip>
    </ChipGroup>
  ),
};

/** The row wraps; a label longer than the row ends in an ellipsis. */
export const Narrow: Story = {
  render: () => (
    <div style={{ inlineSize: 220 }}>
      <ChipGroup aria-label="Team" multiple defaultValue={["long", "ops"]}>
        <Chip value="long">Finance and operations, northern region</Chip>
        <Chip value="ops">Operations</Chip>
        <Chip value="hr">People</Chip>
        <Chip value="it">IT</Chip>
      </ChipGroup>
    </div>
  ),
};

export const Compact: Story = {
  render: () => (
    <div data-psi-density="compact">
      <ChipGroup aria-label="Status" multiple defaultValue={["open"]}>{statuses}</ChipGroup>
    </div>
  ),
};
