import React from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { Checkbox } from "./Checkbox.js";
import { Field } from "../Field/Field.js";

const meta: Meta<typeof Checkbox> = {
  title: "Components/Checkbox",
  component: Checkbox,
  argTypes: {
    checked: { control: "boolean" },
    disabled: { control: "boolean" },
  },
};

export default meta;
type Story = StoryObj<typeof Checkbox>;

export const Default: Story = {
  args: { children: "Accept terms" },
};

export const Checked: Story = {
  args: { children: "I agree", checked: true },
};

export const Disabled: Story = {
  args: { children: "Can't touch this", disabled: true },
};

export const States: Story = {
  render: () => (
    <div style={{ display: "flex", flexDirection: "column", gap: "var(--psi-space-12)" }}>
      <Checkbox>Unchecked</Checkbox>
      <Checkbox defaultChecked>Checked</Checkbox>
      <Checkbox disabled>Disabled</Checkbox>
      <Checkbox disabled defaultChecked>Disabled checked</Checkbox>
    </div>
  ),
};

/** D103: the mixed state, a dash in the checked colours, beside unchecked
 * and checked for comparison. A "select all" over a partial selection. */
export const Indeterminate: Story = {
  render: () => (
    <div style={{ display: "flex", flexDirection: "column", gap: "var(--psi-space-12)" }}>
      <Checkbox>None selected</Checkbox>
      <Checkbox indeterminate>Some selected</Checkbox>
      <Checkbox defaultChecked>All selected</Checkbox>
      <Checkbox indeterminate disabled>Some selected, disabled</Checkbox>
    </div>
  ),
};

/** D108: in an invalid group Field every checkbox is aria-invalid, and the
 * unchecked boxes outline in the error colour; a ticked one keeps its accent. */
export const InvalidGroup: Story = {
  render: () => (
    <Field group label="Notify me by" error="Pick at least two.">
      <div style={{ display: "flex", flexDirection: "column", gap: "var(--psi-space-12)" }}>
        <Checkbox defaultChecked>Email</Checkbox>
        <Checkbox>SMS</Checkbox>
        <Checkbox>Push</Checkbox>
      </div>
    </Field>
  ),
};

/** D135: in a Field that is not a group, the box is the Field's control. The Field's label
 * and its own name it, the Field's message describes it, and the Field's error makes it invalid. */
export const InAField: Story = {
  render: () => (
    <div style={{ display: "grid", gap: 24 }}>
      <Field label="Notifications" error="Choose how we reach you." required>
        <Checkbox>Email me weekly</Checkbox>
      </Field>
      <Field error="You must accept the terms.">
        <Checkbox>I accept the terms</Checkbox>
      </Field>
    </div>
  ),
};

/** D191: a label that wraps keeps its box beside the first line. */
export const WrappedLabel: Story = {
  render: () => (
    <div style={{ display: "grid", gap: "var(--psi-space-12)", inlineSize: 240 }}>
      <Checkbox>One line</Checkbox>
      <Checkbox defaultChecked>Send me a summary of every shipment that left the warehouse this week</Checkbox>
      <Checkbox indeterminate>Include orders that were changed after the first invoice was sent</Checkbox>
    </div>
  ),
};

/** D199: a line under the label, read as the box's description. A press on it ticks the box. */
export const WithDescription: Story = {
  render: () => (
    <div style={{ display: "grid", gap: "var(--psi-space-12)", inlineSize: 280 }}>
      <Checkbox defaultChecked description="One message a week, on Monday.">Weekly summary</Checkbox>
      <Checkbox description="Sent at once, by email and by text message to every number on the account.">
        Failed payments
      </Checkbox>
      <Checkbox disabled description="Ask an administrator to turn this on.">Exports</Checkbox>
    </div>
  ),
};
