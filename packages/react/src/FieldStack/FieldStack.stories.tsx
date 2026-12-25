import React from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { FieldStack } from "./FieldStack.js";
import { Field } from "../Field/Field.js";
import { Input } from "../Input/Input.js";
import { Select } from "../Select/Select.js";
import { Textarea } from "../Textarea/Textarea.js";
import { Combobox } from "../Combobox/Combobox.js";
import { Checkbox } from "../Checkbox/Checkbox.js";
import { CheckboxGroup } from "../Checkbox/CheckboxGroup.js";
import { RadioGroup } from "../RadioGroup/RadioGroup.js";
import { Radio } from "../RadioGroup/Radio.js";

const meta: Meta<typeof FieldStack> = {
  title: "Components/FieldStack",
  component: FieldStack,
};
export default meta;
type Story = StoryObj<typeof FieldStack>;

function Form({ labelPosition = "start", longLabel = false }: { labelPosition?: "start" | "top"; longLabel?: boolean }) {
  const [status, setStatus] = React.useState("active");
  return (
    <FieldStack labelPosition={labelPosition}>
      <Field label="Name" required>
        <Input size={32} defaultValue="Ada Lovelace" />
      </Field>
      <Field label={longLabel ? "Card group that decides the profile every new card is issued with" : "Card group"} description="The group decides the profile.">
        <Select size={32} defaultValue="retail">
          <option value="retail">Retail</option>
          <option value="corporate">Corporate</option>
        </Select>
      </Field>
      <Field group label="Status" error="Blocked cards cannot be reissued.">
        <RadioGroup value={status} onValueChange={setStatus}>
          <Radio value="active">Active</Radio>
          <Radio value="blocked">Blocked</Radio>
        </RadioGroup>
      </Field>
      <Field>
        <Checkbox defaultChecked>Notify the owner</Checkbox>
      </Field>
      <Field label="Notes" labelPosition="top">
        <Textarea defaultValue="Spans both columns, with its label above." />
      </Field>
    </FieldStack>
  );
}

/** D115 — a form whose labels share one column, as wide as the longest label. */
export const SideLabels: Story = { render: () => <div style={{ maxWidth: 640 }}><Form /></div> };

function Groups() {
  const boxes = (
    <CheckboxGroup defaultValue={["email"]}>
      <Checkbox value="email">Email</Checkbox>
      <Checkbox value="sms">Text message</Checkbox>
    </CheckboxGroup>
  );
  return (
    <div style={{ display: "grid", gap: 32, maxWidth: 640 }}>
      <FieldStack labelPosition="start">
        <Field label="Name">
          <Input size={32} />
        </Field>
        <Field group label="Notify me by">
          {boxes}
        </Field>
        <Field group label="Plan">
          <RadioGroup defaultValue="free">
            <Radio value="free">Free</Radio>
            <Radio value="team">Team</Radio>
          </RadioGroup>
        </Field>
      </FieldStack>
      <Field group label="On its own" labelPosition="start">
        {boxes}
      </Field>
      <Field label="An input on its own" labelPosition="start">
        <Input size={32} />
      </Field>
    </div>
  );
}

/** D218: groups beside their labels, in a stack and on their own. For the browser tests. */
export const SideLabelGroups: Story = { tags: ["no-vr"], render: () => <Groups /> };

/** A label longer than --psi-field-label-max-width (240px) wraps. */
export const LongLabel: Story = { render: () => <div style={{ maxWidth: 640 }}><Form longLabel /></div> };

/** Under 480px of the stack's own width, every label returns above its control. */
export const Narrow: Story = { render: () => <div style={{ width: 400 }}><Form /></div> };

/** A theme's --psi-field-label-align: end puts each label against its control. */
export const LabelsAtTheEnd: Story = {
  render: () => (
    <div style={{ maxWidth: 640, ["--psi-field-label-align" as string]: "end" }}>
      <Form />
    </div>
  ),
};

/** The columns and the label's alignment are logical, so right-to-left mirrors them. */
export const RightToLeft: Story = { render: () => <div dir="rtl" style={{ maxWidth: 640 }}><Form /></div> };

/** labelPosition="top": a column of Fields with the gap, as Stack would lay them out. */
export const LabelsAbove: Story = { render: () => <div style={{ maxWidth: 420 }}><Form labelPosition="top" /></div> };

/** D125: a stacked form in a wide column stops at --psi-field-stack-max-width (640px). Each control takes its
 * Field's controlWidth; Notes, without one, fills the control column. */
export const Capped: Story = {
  render: () => (
    <div style={{ width: 960 }}>
      <FieldStack labelPosition="start">
        <Field label="Display name" controlWidth={320}>
          <Input size={32} defaultValue="Ada Lovelace" />
        </Field>
        <Field label="ICCID" controlWidth={240} description="19 or 20 digits.">
          <Input size={32} defaultValue="89490200001234567890" />
        </Field>
        <Field label="Rows per page" controlWidth={80}>
          <Select size={32} defaultValue="50">
            <option value="25">25</option>
            <option value="50">50</option>
            <option value="100">100</option>
          </Select>
        </Field>
        <Field label="Notes">
          <Textarea rows={3} />
        </Field>
      </FieldStack>
    </div>
  ),
};

const countries = [
  { value: "de", label: "Germany" },
  { value: "nl", label: "Netherlands" },
];

/** D175: placeholders, helper lines and an error in one form. The helper lines and the placeholders are text
 * a user reads, so they take fg-secondary, 4.5:1 or more in every theme. */
export const TextToRead: Story = {
  render: () => (
    <div style={{ width: 480 }}>
      <FieldStack>
        <Field label="Full name" description="As printed on the passport.">
          <Input size={32} placeholder="Ada Lovelace" />
        </Field>
        <Field label="Email" description="Used for sign-in." error="Enter an address with an @ in it." required>
          <Input size={32} type="email" defaultValue="ada.example.com" />
        </Field>
        <Field label="Country" description="Where the invoice is sent.">
          <Combobox options={countries} placeholder="Search a country" />
        </Field>
        <Field label="Plan" description="Billed monthly. You can change it later.">
          <Select size={32} defaultValue="pro">
            <option value="free">Free</option>
            <option value="pro">Pro</option>
          </Select>
        </Field>
        <Field label="Notes" description="Only your team sees them.">
          <Textarea maxLength={280} placeholder="Anything we should know" />
        </Field>
      </FieldStack>
    </div>
  ),
};

/** D175: a Field inside a wrapper is not a grid item of the stack, so it keeps two columns of its own and its
 * control still shrinks with it. */
export const WrappedField: Story = {
  render: () => (
    <div style={{ width: 520 }}>
      <FieldStack labelPosition="start">
        <Field label="Name">
          <Input size={32} defaultValue="Ada Lovelace" />
        </Field>
        <div data-testid="wrapper" style={{ gridColumn: "1 / -1" }}>
          <Field label="Address" controlWidth={480} description="Inside a wrapper.">
            <Input size={32} defaultValue="Unter den Linden 1, 10117 Berlin" />
          </Field>
        </div>
      </FieldStack>
    </div>
  ),
};
