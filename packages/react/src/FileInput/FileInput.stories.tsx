import React from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { Dialog } from "../Dialog/Dialog.js";
import { Field } from "../Field/Field.js";
import { Input } from "../Input/Input.js";
import { FileInput } from "./FileInput.js";

const meta: Meta<typeof FileInput> = {
  title: "Components/FileInput",
  component: FileInput,
  argTypes: {
    size: { control: "select", options: [24, 32, 40, 48] },
    error: { control: "boolean" },
    disabled: { control: "boolean" },
  },
};

export default meta;
type Story = StoryObj<typeof FileInput>;

const chosen = { name: "cards-november.csv" };

/** In a Field, empty and with a file, beside an Input of the same size. */
export const InField: Story = {
  render: () => (
    <div style={{ display: "grid", gap: 24, maxWidth: 320 }}>
      <Field label="Batch name"><Input defaultValue="November" /></Field>
      <Field label="Card file" description="CSV, up to 10 MB."><FileInput accept=".csv" /></Field>
      <Field label="Saved file"><FileInput file={chosen} /></Field>
    </div>
  ),
};

export const States: Story = {
  render: () => (
    <div style={{ display: "grid", gap: 24, maxWidth: 320 }}>
      <Field label="In error" required requiredText="(Required)" error="Add a card file."><FileInput /></Field>
      <Field label="Disabled"><FileInput disabled /></Field>
      <Field label="Disabled with a file"><FileInput disabled file={chosen} /></Field>
      <Field label="A long name"><FileInput file={{ name: "cards-november-second-batch-corrected-final.csv" }} /></Field>
    </div>
  ),
};

export const AllSizes: Story = {
  render: () => (
    <div style={{ display: "grid", gap: 12, maxWidth: 320 }}>
      {([24, 32, 40, 48] as const).map((size) => (
        <FileInput key={size} size={size} aria-label={`Size ${size}`} file={size > 32 ? chosen : null} />
      ))}
    </div>
  ),
};

/** A form that re-renders on `input`, which the browser sends before `change`.
 * The chosen file must survive that render (D158). */
export const InFormThatTracksChanges: Story = {
  render: function Render() {
    const [file, setFile] = React.useState<{ name: string } | null>(null);
    const [edits, setEdits] = React.useState(0);
    return (
      <form onInput={() => setEdits((n) => n + 1)} style={{ maxWidth: 320 }}>
        <Field label="Card file" description={edits > 0 ? "Not saved" : "No changes"}>
          <FileInput file={file} onFileChange={setFile} />
        </Field>
      </form>
    );
  },
};

/** A cancelled picker must not close the dialog (D158). */
export const InDialog: Story = {
  render: function Render() {
    const [open, setOpen] = React.useState(true);
    return (
      <Dialog open={open} onClose={() => setOpen(false)} title="New card import">
        <Field label="Card file"><FileInput /></Field>
      </Dialog>
    );
  },
};
