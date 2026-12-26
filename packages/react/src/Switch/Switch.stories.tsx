import React, { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { Switch } from "./Switch.js";
import { Button } from "../Button/Button.js";
import { Checkbox } from "../Checkbox/Checkbox.js";
import { Select } from "../Select/Select.js";
import { Field } from "../Field/Field.js";

const meta: Meta<typeof Switch> = {
  title: "Components/Switch",
  component: Switch,
  argTypes: {
    checked: { control: "boolean" },
    disabled: { control: "boolean" },
  },
};

export default meta;
type Story = StoryObj<typeof Switch>;

export const Default: Story = {
  args: { children: "Dark mode" },
};

export const Checked: Story = {
  args: { children: "Enabled", checked: true },
};

export const Disabled: Story = {
  args: { children: "Locked", disabled: true },
};

export const States: Story = {
  render: () => (
    <div style={{ display: "flex", flexDirection: "column", gap: "var(--psi-space-12)" }}>
      <Switch>Off</Switch>
      <Switch defaultChecked>On</Switch>
      <Switch disabled>Disabled off</Switch>
      <Switch disabled defaultChecked>Disabled on</Switch>
    </div>
  ),
};

/** D135: in a Field that is not a group, the switch is the Field's control. The Field's label
 * and its own name it, the Field's message describes it, and the Field's error makes it invalid. */
export const InAField: Story = {
  render: () => (
    <div style={{ display: "grid", gap: 24 }}>
      <Field label="Notifications" error="Choose how we reach you." required>
        <Switch>Email me weekly</Switch>
      </Field>
    </div>
  ),
};

/** D191: a label that wraps keeps its track beside the first line. */
export const WrappedLabel: Story = {
  render: () => (
    <div style={{ display: "grid", gap: "var(--psi-space-12)", inlineSize: 240 }}>
      <Switch>One line</Switch>
      <Switch defaultChecked>Send me a message when a shipment is late by more than one day</Switch>
    </div>
  ),
};

/** D191: marked aria-invalid, by a Field or by you, the track takes an outline
 * in the error colour, on or off. */
export const InError: Story = {
  render: () => (
    <Field group label="Alerts" error="Turn on at least one that works.">
      <div style={{ display: "grid", gap: "var(--psi-space-12)" }}>
        <Switch>Email</Switch>
        <Switch defaultChecked>SMS</Switch>
      </div>
    </Field>
  ),
};

/** D211: a line under the label, read as the switch's description. A press on it turns the switch. */
export const WithDescription: Story = {
  render: () => (
    <div style={{ display: "grid", gap: "var(--psi-space-12)", inlineSize: 280 }}>
      <Switch defaultChecked description="One message a week, on Monday.">Weekly summary</Switch>
      <Switch description="Sent at once, by email and by text message to every number on the account.">
        Failed payments
      </Switch>
      <Switch disabled description="Ask an administrator to turn this on.">Exports</Switch>
    </div>
  ),
};

/** D226: with no visible label it still answers to a press in 36 by 24px, and takes the room of its track. */
export const WithoutLabel: Story = {
  render: () => (
    <div style={{ display: "flex", gap: "var(--psi-space-12)" }}>
      <Switch aria-label="Email" />
      <Switch aria-label="SMS" defaultChecked />
      <Switch aria-label="Post" disabled />
    </div>
  ),
};

/** Driven by the browser tests: what the app holds stays through a form's reset (D226). */
export const InFormReset: Story = {
  tags: ["no-vr"],
  render: function Render() {
    const [on, setOn] = useState(false);
    const [ticked, setTicked] = useState(false);
    const [city, setCity] = useState("a");
    const [said, setSaid] = useState("");
    return (
      <form style={{ display: "grid", gap: "var(--psi-space-12)", inlineSize: 240 }}>
        <Switch checked={on} onChange={(e) => setOn(e.target.checked)}>Held switch</Switch>
        <Checkbox checked={ticked} onChange={(e) => setTicked(e.target.checked)}>Held box</Checkbox>
        <Select aria-label="Held select" value={city} onChange={(e) => setCity(e.target.value)}>
          <option value="a">A</option>
          <option value="b">B</option>
        </Select>
        <Switch onChange={(e) => setSaid(e.target.checked ? "on" : "off")}>Own switch</Switch>
        <output>{said}</output>
        <Button type="reset" variant="neutral">Reset</Button>
      </form>
    );
  },
};
