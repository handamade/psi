import { useState } from "react";
import type { FormEvent, ReactNode } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { Button } from "../Button/Button.js";
import { Dialog } from "../Dialog/Dialog.js";
import { Field } from "../Field/Field.js";
import { FieldStack } from "../FieldStack/FieldStack.js";
import { Input } from "../Input/Input.js";
import { Toolbar } from "../Toolbar/Toolbar.js";
import { DatePicker } from "./DatePicker.js";

const meta: Meta<typeof DatePicker> = {
  title: "Components/DatePicker",
  component: DatePicker,
  // Never the real day: a picture of it would change at midnight.
  args: { locale: "en-GB", today: "2026-12-24" },
};
export default meta;
type Story = StoryObj<typeof DatePicker>;

const base = { locale: "en-GB", today: "2026-12-24" };
const weekends = (_: string, weekday: number) => weekday === 0 || weekday === 6;
const at = "2026-12-24T14:03:12";
const narrow = { maxWidth: 240 };
/** The panel in the top layer adds nothing to the page's height. */
const Room = ({ children }: { children: ReactNode }) => <div style={{ ...narrow, minHeight: 400 }}>{children}</div>;
/** For the camera only: nobody wants a panel that opens by itself. */
const opened: Story["play"] = ({ canvasElement, globals }) => {
  if (globals.vr) canvasElement.querySelector<HTMLElement>("[data-psi-date-open]")!.click();
};

export const Default: Story = {
  render: (args) => (
    <Room>
      <Field label="Trade date" description="A weekday.">
        <DatePicker {...args} isDateUnavailable={weekends} marks={[{ date: "2026-12-29", label: "Settlement date" }]} defaultValue="2026-12-22" clearable />
      </Field>
    </Room>
  ),
};

export const Open: Story = { render: Default.render, play: opened };

export const OpenCompact: Story = {
  render: (args, context) => <div data-psi-density="compact">{Default.render!(args, context)}</div>,
  play: opened,
};

export const AllSizes: Story = {
  render: () => (
    <div style={{ ...narrow, display: "grid", gap: 12 }}>
      {([24, 32, 40, 48] as const).map((size) => (
        <DatePicker key={size} {...base} aria-label={`Size ${size}`} size={size} defaultValue="2026-12-24" clearable />
      ))}
    </div>
  ),
};

export const States: Story = {
  render: () => (
    <div style={narrow}>
      <FieldStack>
        <Field label="Empty"><DatePicker {...base} /></Field>
        <Field label="German"><DatePicker {...base} locale="de" /></Field>
        <Field label="In error" error="Enter 31 December 2026 or earlier."><DatePicker {...base} max="2026-12-31" defaultValue="2027-01-04" clearable /></Field>
        <Field label="Disabled"><DatePicker {...base} defaultValue="2026-12-24" clearable disabled /></Field>
        <Field label="Read only"><DatePicker {...base} defaultValue="2026-12-24" clearable readOnly /></Field>
      </FieldStack>
    </div>
  ),
};

export const InAToolbar: Story = {
  render: () => (
    <Toolbar>
      <Input aria-label="Payee" placeholder="Payee" />
      <DatePicker {...base} aria-label="Due" />
      <Button variant="neutral">Find</Button>
    </Toolbar>
  ),
};

export const InAToolbarWithTime: Story = {
  render: () => (
    <Toolbar>
      <Input aria-label="Payee" placeholder="Payee" />
      <DatePicker {...base} locale="en-US" time="second" defaultValue={at} aria-label="Due" clearable presets={[{ label: "Now", value: (_, now) => now }]} />
      <Button variant="neutral">Find</Button>
    </Toolbar>
  ),
};

/** To the minute or the second, in the locale's own clock (D210). */
export const WithTime: Story = {
  render: () => (
    <div style={narrow}>
      <FieldStack>
        <Field label="To the minute"><DatePicker {...base} time="minute" defaultValue={at} clearable /></Field>
        <Field label="To the second"><DatePicker {...base} time="second" defaultValue={at} clearable /></Field>
        <Field label="American"><DatePicker {...base} locale="en-US" time="second" defaultValue={at} clearable /></Field>
        <Field label="Empty"><DatePicker {...base} locale="en-US" time="second" /></Field>
        <Field label="Machine form"><DatePicker {...base} format="yyyy-MM-dd" time="second" defaultValue={at} /></Field>
      </FieldStack>
    </div>
  ),
};

export const OpenWithTime: Story = {
  render: (args) => (
    <div style={{ ...narrow, minHeight: 460 }}>
      <Field label="Cut-off">
        <DatePicker {...args} time="minute" defaultValue={at} clearable />
      </Field>
    </div>
  ),
  play: opened,
};

export const OpenWithTimeCompact: Story = {
  render: (args, context) => <div data-psi-density="compact">{OpenWithTime.render!({ ...args, locale: "en-US" }, context)}</div>,
  play: opened,
};

/** A time that is off, and why (D226). */
export const OpenTimeOff: Story = {
  render: (args) => (
    <div style={{ ...narrow, minHeight: 480 }}>
      <Field label="Pickup" error="Choose a time when pickup is open.">
        <DatePicker
          {...args}
          time="minute"
          defaultValue="2026-12-22T18:30"
          isTimeUnavailable={(time) => (time < "09:00" || time >= "17:00") && "Pickup is from 09:00 to 17:00."}
        />
      </Field>
    </div>
  ),
  play: opened,
};

/** Quick choices, and the reason a day is off (D210). */
export const Presets: Story = {
  render: (args) => (
    <Room>
      <Field label="Trade date">
        <DatePicker
          {...args}
          defaultValue="2026-12-25"
          isDateUnavailable={(date) => ({ "2026-12-25": "Bank holiday", "2026-12-28": "Bank holiday" })[date]}
          presets={[
            { label: "Today", value: (today) => today },
            { label: "Year end", value: "2026-12-31" },
          ]}
        />
      </Field>
    </Room>
  ),
  play: opened,
};

/** Driven by the browser tests: a field as wide as `controlWidth`, in a form in a Dialog. */
export const InADialog: Story = {
  tags: ["no-vr"],
  render: function Render() {
    const [open, setOpen] = useState(true);
    const [sent, setSent] = useState("");
    const send = (event: FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      setSent(String(new FormData(event.currentTarget).get("due")));
    };
    return (
      <>
        <Button variant="neutral" onClick={() => setOpen(true)}>Payment</Button>
        <Dialog open={open} onClose={() => setOpen(false)} title="Payment">
          <form onSubmit={send}>
            <FieldStack>
              <Field label="Due" controlWidth={160}><DatePicker {...base} name="due" /></Field>
              <Toolbar>
                <Button type="submit" variant="accent">Save</Button>
                <Button type="reset" variant="ghost">Reset</Button>
              </Toolbar>
              <output>{sent}</output>
            </FieldStack>
          </form>
        </Dialog>
      </>
    );
  },
};
