import React, { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { Select } from "./Select.js";
import { Field } from "../Field/Field.js";
import { Button } from "../Button/Button.js";

const meta: Meta<typeof Select> = {
  title: "Components/Select",
  component: Select,
  argTypes: {
    size: {
      control: "select",
      options: [24, 32, 40, 48],
    },
    error: { control: "boolean" },
    disabled: { control: "boolean" },
  },
};

export default meta;
type Story = StoryObj<typeof Select>;

export const Default: Story = {
  args: {
    children: (
      <>
        <option>Option 1</option>
        <option>Option 2</option>
        <option>Option 3</option>
      </>
    ),
  },
};

export const Error: Story = {
  args: {
    error: true,
    children: (
      <>
        <option>Option 1</option>
        <option>Option 2</option>
      </>
    ),
  },
};

export const Disabled: Story = {
  args: {
    disabled: true,
    children: (
      <>
        <option>Option 1</option>
        <option>Option 2</option>
      </>
    ),
  },
};

export const AllSizes: Story = {
  render: () => (
    <div style={{ display: "flex", flexDirection: "column", gap: "var(--psi-space-12)", maxWidth: 320 }}>
      {([24, 32, 40, 48] as const).map((size) => (
        <Select key={size} size={size}>
          <option>Size {size}</option>
          <option>Another option</option>
        </Select>
      ))}
    </div>
  ),
};

/** First load: nothing to choose yet, so the closed control says so. */
export const Loading: Story = {
  render: () => (
    <Select aria-label="Plan" loading defaultValue="">
      <option value="" disabled>Choose a plan</option>
    </Select>
  ),
};

/** A refetch: the last options are kept, and the value keeps showing. */
export const Refetching: Story = {
  render: () => (
    <Select aria-label="Plan" loading defaultValue="pro">
      <option value="">All plans</option>
      <option value="free">Free</option>
      <option value="pro">Pro</option>
    </Select>
  ),
};

export const LoadingInAField: Story = {
  render: () => (
    <Field label="Plan" description="Billed monthly" controlWidth={240}>
      <Select loading defaultValue="">
        <option value="" disabled>Choose a plan</option>
      </Select>
    </Field>
  ),
};

/** The saved plan is held, and submitted, while its option loads. The button
 * stands in for the request. */
function HeldValueDemo() {
  const [loading, setLoading] = useState(true);
  return (
    <form style={{ display: "flex", flexDirection: "column", gap: "var(--psi-space-12)", maxWidth: 320 }}>
      <Select name="plan" aria-label="Plan" loading={loading} defaultValue="pro">
        <option value="">Choose a plan</option>
        {!loading && (
          <>
            <option value="free">Free</option>
            <option value="pro">Pro</option>
          </>
        )}
      </Select>
      <Button type="button" variant="neutral" onClick={() => setLoading((now) => !now)}>Toggle loading</Button>
    </form>
  );
}

export const LoadingWithAHeldValue: Story = { render: () => <HeldValueDemo /> };
