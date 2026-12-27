import type { ReactNode } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { Button } from "../Button/Button.js";
import { Field } from "../Field/Field.js";
import { FieldStack } from "../FieldStack/FieldStack.js";
import { Toolbar } from "../Toolbar/Toolbar.js";
import { DateRangePicker } from "./DateRangePicker.js";
import type { DateRangePickerProps } from "./DateRangePicker.js";

const meta: Meta<typeof DateRangePicker> = {
  title: "Components/DateRangePicker",
  component: DateRangePicker,
  // Never the real day: a picture of it would change at midnight.
  args: { locale: "en-GB", today: "2026-12-24" },
};
export default meta;
type Story = StoryObj<typeof DateRangePicker>;

const base = { locale: "en-GB", today: "2026-12-24" };
const range = { start: "2026-12-10", end: "2026-12-22" };
const times = { start: "2026-12-10T09:30:00", end: "2026-12-22T17:45:30" };
const presets: DateRangePickerProps["presets"] = [
  { label: "Today", value: (today) => ({ start: today, end: today }) },
  { label: "Yesterday", value: { start: "2026-12-23", end: "2026-12-23" } },
  { label: "Last 7 days", value: (today) => ({ start: "2026-12-18", end: today }) },
];
const narrow = { maxWidth: 320 };
const Room = ({ children }: { children: ReactNode }) => <div style={{ ...narrow, minHeight: 400 }}>{children}</div>;
/** For the camera only: nobody wants a panel that opens by itself. */
const opened: Story["play"] = ({ canvasElement, globals }) => {
  if (globals.vr) canvasElement.querySelector<HTMLElement>("[data-psi-date-open]")!.click();
};

export const Default: Story = {
  render: (args) => (
    <Room>
      <Field label="Period">
        <DateRangePicker {...args} defaultValue={range} clearable />
      </Field>
    </Room>
  ),
};

export const Open: Story = { render: Default.render, play: opened };

export const OpenCompact: Story = {
  render: (args, context) => <div data-psi-density="compact">{Default.render!(args, context)}</div>,
  play: opened,
};

export const OpenRightToLeft: Story = {
  render: (args) => (
    <div dir="rtl">
      <Room>
        <DateRangePicker {...args} locale="he" aria-label="תקופה" defaultValue={range} />
      </Room>
    </div>
  ),
  play: opened,
};

export const AllSizes: Story = {
  render: () => (
    <div style={{ ...narrow, display: "grid", gap: 12 }}>
      {([24, 32, 40, 48] as const).map((size) => (
        <DateRangePicker key={size} {...base} aria-label={`Size ${size}`} size={size} defaultValue={range} clearable />
      ))}
    </div>
  ),
};

export const States: Story = {
  render: () => (
    <div style={narrow}>
      <FieldStack>
        <Field label="Empty"><DateRangePicker {...base} /></Field>
        <Field label="In error" error="The end is before the start."><DateRangePicker {...base} defaultValue={{ start: "2026-12-22", end: "2026-12-10" }} /></Field>
        <Field label="Disabled"><DateRangePicker {...base} defaultValue={range} disabled /></Field>
      </FieldStack>
    </div>
  ),
};

export const InAToolbar: Story = {
  render: () => (
    <Toolbar>
      <DateRangePicker {...base} aria-label="Period" />
      <Button variant="neutral">Find</Button>
    </Toolbar>
  ),
};

/** To the second: on two lines where one is too short (D210). */
export const WithTime: Story = {
  render: () => (
    <div style={{ display: "grid", gap: 24 }}>
      <div style={{ maxWidth: 480 }}>
        <Field label="With room"><DateRangePicker {...base} time="second" defaultValue={times} clearable /></Field>
      </div>
      <div style={narrow}>
        <FieldStack>
          <Field label="Without"><DateRangePicker {...base} time="second" defaultValue={times} clearable /></Field>
          <Field label="American"><DateRangePicker {...base} locale="en-US" time="second" defaultValue={times} clearable /></Field>
          <Field label="Empty"><DateRangePicker {...base} time="minute" /></Field>
        </FieldStack>
      </div>
    </div>
  ),
};

export const OpenWithTime: Story = {
  render: (args) => (
    <div style={{ maxWidth: 480, minHeight: 500 }}>
      <Field label="Period">
        <DateRangePicker {...args} time="second" defaultValue={times} clearable />
      </Field>
    </div>
  ),
  play: opened,
};

export const OpenWithTimeCompact: Story = {
  render: (args, context) => <div data-psi-density="compact">{OpenWithTime.render!({ ...args, locale: "en-US" }, context)}</div>,
  play: opened,
};

/** Quick choices (D210): below a field, and on a toolbar's line. */
export const Presets: Story = {
  render: () => (
    <div style={{ display: "grid", gap: 24 }}>
      <div style={narrow}>
        <Field label="Period" description="Up to today."><DateRangePicker {...base} presets={presets} defaultValue={range} /></Field>
      </div>
      <Toolbar>
        <DateRangePicker {...base} aria-label="Period" time="second" defaultValue={times} presets={presets} clearable />
        <Button variant="neutral">Find</Button>
      </Toolbar>
    </div>
  ),
};

/** The choice in force is marked (D226): the one whose range the fields hold. */
export const PresetInForce: Story = {
  render: () => (
    <div style={{ display: "grid", gap: 24 }}>
      <div style={narrow}>
        <Field label="Period"><DateRangePicker {...base} presets={presets} defaultValue={{ start: "2026-12-18", end: "2026-12-24" }} /></Field>
      </div>
      <div style={narrow} data-psi-density="compact">
        <Field label="Compact"><DateRangePicker {...base} presets={presets} defaultValue={{ start: "2026-12-24", end: "2026-12-24" }} /></Field>
      </div>
      <div style={narrow}>
        <Field label="Disabled"><DateRangePicker {...base} presets={presets} defaultValue={{ start: "2026-12-23", end: "2026-12-23" }} disabled /></Field>
      </div>
    </div>
  ),
};
