import type { ReactNode } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { Button } from "../Button/Button.js";
import { Field } from "../Field/Field.js";
import { FieldStack } from "../FieldStack/FieldStack.js";
import { Toolbar } from "../Toolbar/Toolbar.js";
import { DateRangePicker } from "./DateRangePicker.js";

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
