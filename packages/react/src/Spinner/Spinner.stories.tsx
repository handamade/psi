import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { Button } from "../Button/Button.js";
import { PsiProvider } from "../PsiProvider/PsiProvider.js";
import { StatusTag } from "../StatusTag/StatusTag.js";
import { Table } from "../Table/Table.js";
import { TableBody } from "../Table/TableBody.js";
import { TableCell } from "../Table/TableCell.js";
import { TableContainer } from "../Table/TableContainer.js";
import { TableRow } from "../Table/TableRow.js";
import { Text } from "../Text/Text.js";
import { Spinner } from "./Spinner.js";

/** A task in progress whose length nobody knows (D184). It says its text to a
 * screen reader once; the app says how the task ended. */
const meta: Meta<typeof Spinner> = { title: "Feedback/Spinner", component: Spinner };
export default meta;
type Story = StoryObj<typeof Spinner>;

export const WithText: Story = { args: { children: "Reading the card…" } };

/** 12, 16 (the default), 20 and 24px, with the text sizes they sit beside. */
export const Sizes: Story = {
  render: () => (
    <div style={{ display: "grid", gap: 12 }}>
      {([[12, 12], [16, 14], [20, 16], [24, 18]] as const).map(([size, text]) => (
        <Text key={size} size={text}><Spinner size={size}>Reading the card…</Spinner></Text>
      ))}
    </div>
  ),
};

/** Beside a sentence, in it, in a StatusTag, alone, and with text that wraps:
 * the colour is always the text's. */
export const InPlace: Story = {
  render: () => (
    <div style={{ display: "grid", gap: 16, justifyItems: "start", font: "var(--psi-text-14-20-regular)", color: "var(--psi-fg-primary)" }}>
      <Text tone="secondary"><Spinner>Importing 240 cards. You can leave this page.</Spinner></Text>
      <p style={{ margin: 0 }}>Import: <Spinner>in progress</Spinner>, started at 14:20.</p>
      <p style={{ margin: 0 }}>Alone in a line <Spinner label="Reading the card…" /> of text.</p>
      <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
        <StatusTag status="neutral" glyph={false}><Spinner size={12}>Reading</Spinner></StatusTag>
        <StatusTag status="neutral" size={20} glyph={false}><Spinner size={12}>Reading</Spinner></StatusTag>
        <StatusTag status="warning" glyph={false}><Spinner size={12}>Retrying</Spinner></StatusTag>
      </div>
      <div style={{ inlineSize: 180 }} data-testid="wrapped"><Spinner>Importing 240 cards. You can leave this page.</Spinner></div>
    </div>
  ),
};

/** Its hidden texts stay inside a box that scrolls. */
export const InScroller: Story = {
  tags: ["no-vr"],
  render: () => (
    <TableContainer maxBlockSize={200} aria-label="Cards">
      <Table>
        <TableBody>
          {Array.from({ length: 80 }, (_, i) => (
            <TableRow key={i}><TableCell><Spinner announce={i === 79} label="Reading" /></TableCell></TableRow>
          ))}
        </TableBody>
      </Table>
    </TableContainer>
  ),
};

function Announced() {
  const [step, setStep] = useState(0);
  return (
    <div style={{ display: "flex", gap: 16, alignItems: "center" }}>
      <Button onClick={() => setStep((n) => n + 1)}>Next step</Button>
      {step === 1 && <Spinner>Reading the card…</Spinner>}
      {step === 2 && <Spinner>Checking the card…</Spinner>}
    </div>
  );
}

/** Each step is said once: by the Spinner's own live region here. */
export const Speaks: Story = { tags: ["no-vr"], render: () => <Announced /> };
/** The same under a PsiProvider, which says it instead. */
export const SpeaksThroughProvider: Story = { tags: ["no-vr"], render: () => <PsiProvider><Announced /></PsiProvider> };
