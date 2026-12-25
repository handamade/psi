import type { Meta, StoryObj } from "@storybook/react-vite";
import { RadioGroup } from "./RadioGroup.js";
import { Radio } from "./Radio.js";
import { Field } from "../Field/Field.js";

const meta: Meta<typeof RadioGroup> = { title: "Components/RadioGroup", component: RadioGroup };
export default meta;
type Story = StoryObj<typeof RadioGroup>;

const options = (
  <>
    <Radio value="problem">Something is broken</Radio>
    <Radio value="idea">An idea</Radio>
    <Radio value="other" disabled>Something else</Radio>
  </>
);

/** D104: in Field's group mode, the legend names the group. */
export const InField: Story = {
  render: () => (
    <Field group label="Category" required requiredText="(Required)">
      <RadioGroup defaultValue="idea">{options}</RadioGroup>
    </Field>
  ),
};

/** The Field's error: every radio is aria-invalid, the message describes the group. */
export const WithError: Story = {
  render: () => (
    <Field group label="Category" required error="Pick a category.">
      <RadioGroup>{options}</RadioGroup>
    </Field>
  ),
};

/** Standalone, a radiogroup named by aria-label, laid out in a row. */
export const Horizontal: Story = {
  render: () => (
    <RadioGroup aria-label="Density" orientation="horizontal" defaultValue="comfortable">
      <Radio value="compact">Compact</Radio>
      <Radio value="comfortable">Comfortable</Radio>
      <Radio value="spacious">Spacious</Radio>
    </RadioGroup>
  ),
};

/** D191: a label that wraps keeps its circle beside the first line. */
export const WrappedLabel: Story = {
  render: () => (
    <div style={{ inlineSize: 240 }}>
      <RadioGroup aria-label="Delivery" defaultValue="slow">
        <Radio value="pickup">Pick up</Radio>
        <Radio value="slow">Standard delivery, which arrives in three to five working days</Radio>
        <Radio value="fast">Express delivery, which arrives on the next working day</Radio>
      </RadioGroup>
    </div>
  ),
};

/** D191: in a Field that is not a group, the group takes the Field's id, label and message. */
export const InAField: Story = {
  render: () => (
    <Field label="Category" description="Pick the closest one.">
      <RadioGroup defaultValue="idea">{options}</RadioGroup>
    </Field>
  ),
};

/** D199: a line under the label, read as the option's description. */
export const WithDescription: Story = {
  render: () => (
    <div style={{ inlineSize: 280 }}>
      <RadioGroup aria-label="Delivery" defaultValue="slow">
        <Radio value="pickup" description="Ready in two hours.">Pick up</Radio>
        <Radio value="slow" description="Arrives in three to five working days. No signature is needed.">Standard</Radio>
        <Radio value="fast" disabled description="Not available for this address.">Express</Radio>
      </RadioGroup>
    </div>
  ),
};

/** D211: a radio beside text of its own, such as in a table's row, is named by
 * `aria-label`. It answers to a press in 24 by 24px and takes the room of its circle. */
export const WithoutLabel: Story = {
  render: () => (
    <RadioGroup aria-label="Default address" defaultValue="office">
      {[["home", "Home, 12 Mill Lane"], ["office", "Office, 4 Harbour Street"]].map(([value, address]) => (
        <div key={value} style={{ display: "flex", alignItems: "center", gap: "var(--psi-space-12)" }}>
          <Radio value={value} aria-label={address} />
          {address}
        </div>
      ))}
    </RadioGroup>
  ),
};
