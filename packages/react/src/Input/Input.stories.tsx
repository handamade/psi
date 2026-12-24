import React from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { Button } from "../Button/Button.js";
import { Field } from "../Field/Field.js";
import { IconSearch } from "../icons/IconSearch.js";
import { Input } from "./Input.js";

const meta: Meta<typeof Input> = {
  title: "Components/Input",
  component: Input,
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
type Story = StoryObj<typeof Input>;

export const Default: Story = {
  args: { placeholder: "Enter text..." },
};

export const Error: Story = {
  args: { placeholder: "Invalid input", error: true },
};

export const Disabled: Story = {
  args: { placeholder: "Disabled", disabled: true },
};

export const AllSizes: Story = {
  render: () => (
    <div style={{ display: "flex", flexDirection: "column", gap: "var(--psi-space-12)", maxWidth: 320 }}>
      <Input size={24} placeholder="Size 24" />
      <Input size={32} placeholder="Size 32" />
      <Input size={40} placeholder="Size 40" />
      <Input size={48} placeholder="Size 48" />
    </div>
  ),
};

export const States: Story = {
  render: () => (
    <div style={{ display: "flex", flexDirection: "column", gap: "var(--psi-space-12)", maxWidth: 320 }}>
      <Input placeholder="Default" />
      <Input placeholder="Error" error />
      <Input placeholder="Disabled" disabled />
      <Input placeholder="With value" defaultValue="Hello world" />
    </div>
  ),
};

/** D116 — the browser draws a date field's picker icon itself, in the scheme
 * the theme declares. VR renders this in light and ember (a dark theme), so a
 * dark icon on a dark field would show. */
export const DateField: Story = {
  args: { type: "date", defaultValue: "2026-11-16", "aria-label": "Date" },
};

const column = { display: "grid", gap: "var(--psi-space-16)", maxWidth: 320 };

/** D199: `prefix` and `suffix` stand inside the field. Text is read as the
 * description; an icon or a button is drawn as given. */
export const PrefixAndSuffix: Story = {
  render: () => (
    <div style={column}>
      {([24, 32, 40, 48] as const).map((size) => (
        <Input key={size} size={size} aria-label={`Address, ${size}`} prefix="https://" suffix=".example.com" defaultValue="shop" />
      ))}
      <Input aria-label="Search orders" prefix={<IconSearch size={16} />} placeholder="Search orders" />
      <Field label="Reference" error="No order has this reference.">
        <Input prefix="#" defaultValue="1042" />
      </Field>
      <Input aria-label="Plan" suffix="per month" defaultValue="Basic" disabled />
    </div>
  ),
};

/** D199: a button empties the field, and one shows the password. The clear
 * button is there while there is text. */
export const ClearAndShowPassword: Story = {
  render: () => (
    <form style={column} onSubmit={(event) => event.preventDefault()}>
      {([24, 32, 40, 48] as const).map((size) => (
        <Input key={size} size={size} aria-label={`Name, ${size}`} clearable revealable type="password" defaultValue="Ada" />
      ))}
      <Input type="search" aria-label="Search" clearable placeholder="Search" defaultValue="Order 1042" />
      <Input type="search" aria-label="Empty search" clearable placeholder="Search" />
      <Input type="date" aria-label="From" clearable defaultValue="2026-12-24" />
      <Field label="Password" description="At least 12 characters.">
        <Input type="password" revealable name="password" autoComplete="new-password" defaultValue="correct horse" />
      </Field>
      <Input aria-label="Read only" clearable readOnly defaultValue="Fixed" />
      <Button type="submit">Save</Button>
    </form>
  ),
};
