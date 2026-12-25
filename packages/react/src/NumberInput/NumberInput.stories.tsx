import React, { useState } from "react";
import type { FormEvent } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { Button } from "../Button/Button.js";
import { Field } from "../Field/Field.js";
import { FieldStack } from "../FieldStack/FieldStack.js";
import { Input } from "../Input/Input.js";
import { Toolbar } from "../Toolbar/Toolbar.js";
import { NumberInput } from "./NumberInput.js";
import type { NumberInputProblem } from "./NumberInput.js";

const meta: Meta<typeof NumberInput> = {
  title: "Components/NumberInput",
  component: NumberInput,
  argTypes: {
    size: { control: "select", options: [24, 32, 40, 48] },
    error: { control: "boolean" },
    disabled: { control: "boolean" },
  },
};

export default meta;
type Story = StoryObj<typeof NumberInput>;

const narrow = { maxWidth: 240 };

export const Percentage: Story = {
  render: () => (
    <div style={narrow}>
      <Field label="Completion threshold" description="From 0 to 100.">
        <NumberInput locale="en" unit="%" fractionDigits={2} min={0} max={100} defaultValue="80" />
      </Field>
    </div>
  ),
};

export const States: Story = {
  render: () => (
    <div style={narrow}>
      <FieldStack>
        <Field label="Empty"><NumberInput locale="en" unit="%" placeholder="0.00" /></Field>
        <Field label="Amount"><NumberInput locale="en" unit="EUR" fractionDigits={2} defaultValue="1250000" /></Field>
        <Field label="In error" error="Enter 100 or less.">
          <NumberInput locale="en" unit="%" fractionDigits={2} max={100} defaultValue="120" />
        </Field>
        <Field label="Disabled"><NumberInput locale="en" unit="%" fractionDigits={2} defaultValue="80" disabled /></Field>
        <Field label="Read only"><NumberInput locale="en" unit="%" fractionDigits={2} defaultValue="80" readOnly /></Field>
      </FieldStack>
    </div>
  ),
};

export const AllSizes: Story = {
  render: () => (
    <div style={{ ...narrow, display: "grid", gap: "var(--psi-space-12)" }}>
      {([24, 32, 40, 48] as const).map((size) => (
        <NumberInput key={size} aria-label={`Size ${size}`} locale="en" size={size} unit="kg" unitLabel="kilograms" defaultValue="1234.5" />
      ))}
    </div>
  ),
};

/** Each locale's own marks, grouping and digits. */
export const Locales: Story = {
  render: () => (
    <div style={narrow}>
      <FieldStack>
        {(["en", "de", "fr", "en-IN", "ar-EG"] as const).map((locale) => (
          <Field key={locale} label={locale}>
            <NumberInput locale={locale} fractionDigits={2} defaultValue="1234567.5" />
          </Field>
        ))}
      </FieldStack>
    </div>
  ),
};

/** With a `step` the field is a spinbutton, and the decimals stay. */
export const Stepped: Story = {
  render: () => (
    <div style={narrow}>
      <Field label="Rate" description="Arrow keys change it by 0.0001.">
        <NumberInput locale="en" step="0.0001" min={0} max={2} grouping={false} defaultValue="1.08500" />
      </Field>
    </div>
  ),
};

const words: Record<NumberInputProblem, string> = {
  unreadable: "Enter a number, such as 12.5.",
  "too-precise": "Use at most two decimal places.",
  "too-low": "Enter 0 or more.",
  "too-high": "Enter 100 or less.",
};

/** The application words each problem in the Field's error. */
export const InForm: Story = {
  render: function InForm() {
    const [threshold, setThreshold] = useState<string | null>("80.00");
    const [problem, setProblem] = useState<NumberInputProblem | null>(null);
    const [sent, setSent] = useState("nothing yet");
    const submit = (event: FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      setSent(JSON.stringify([...new FormData(event.currentTarget)]));
    };
    return (
      <form onSubmit={submit} style={narrow}>
        <FieldStack>
          <Field label="Completion threshold" error={problem && words[problem]}>
            <NumberInput
              locale="en" name="threshold" unit="%" fractionDigits={2} min={0} max={100}
              value={threshold} onValueChange={setThreshold} onProblemChange={setProblem}
            />
          </Field>
          <Field label="Budget">
            <NumberInput locale="en" name="budget" fractionDigits={2} defaultValue="1234567.5" />
          </Field>
          <div className="psi-gap-8" style={{ display: "flex" }}>
            <Button type="submit" variant="accent">Save</Button>
            <Button type="reset">Reset</Button>
          </div>
        </FieldStack>
        <output style={{ display: "block", marginBlockStart: 12, font: "var(--psi-text-12-16-regular)" }}>Sent: {sent}</output>
      </form>
    );
  },
};

/** The same width and height as an Input, in a Toolbar and under compact density. */
export const BesideInput: Story = {
  render: () => (
    <div style={{ display: "grid", gap: "var(--psi-space-24)" }}>
      <Toolbar>
        <Input aria-label="Name" defaultValue="1234.50" />
        <NumberInput aria-label="At least" locale="en" unit="%" defaultValue="1234.50" />
      </Toolbar>
      <div data-psi-density="compact">
        <Toolbar>
          <Input aria-label="Compact name" defaultValue="1234.50" />
          <NumberInput aria-label="Compact at least" locale="en" unit="%" defaultValue="1234.50" />
        </Toolbar>
      </div>
    </div>
  ),
};

function OnSubmitForm() {
  // Wrong until a number is given: an empty field has a null value and no problem.
  const [wrong, setWrong] = useState(true);
  const [submitted, setSubmitted] = useState(false);
  return (
    <form
      style={narrow}
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        setSubmitted(true);
        if (wrong) event.currentTarget.querySelector<HTMLInputElement>('[name="share"]')?.focus();
      }}
    >
      <FieldStack>
        <Field label="Share" description="Up to three decimals." error={submitted && wrong ? "Enter a number from 0 to 100." : undefined}>
          <NumberInput
            name="share"
            locale="en"
            unit="%"
            maxFractionDigits={3}
            min={0}
            max={100}
            showProblem={false}
            onValueChange={(value, problem) => setWrong(value === null || problem !== null)}
          />
        </Field>
        <Button type="submit">Save</Button>
      </FieldStack>
    </form>
  );
}

/** D199: `showProblem={false}` leaves the error look to the form, and
 * `maxFractionDigits` allows decimals without filling them up with zeros. The
 * form finds the field by its name and moves the focus to it. */
export const ErrorsOnSubmit: Story = { render: () => <OnSubmitForm /> };

/** Text or an icon before the number, as on `Input` (D210). */
export const Prefix: Story = {
  render: () => (
    <div style={{ display: "grid", gap: 12, maxWidth: 200 }}>
      <NumberInput aria-label="Price" locale="en" prefix="$" defaultValue="1250.50" fractionDigits={2} />
      <NumberInput aria-label="Price per unit" locale="en" prefix="$" unit="/ kg" unitLabel="per kilogram" defaultValue="3.20" />
      <Input aria-label="Reference" prefix="$" defaultValue="1,250.50" />
      <NumberInput aria-label="In error" locale="en" prefix="$" max={100} defaultValue="250" size={40} />
      <NumberInput aria-label="Disabled" locale="en" prefix="$" defaultValue="250" disabled />
    </div>
  ),
};
