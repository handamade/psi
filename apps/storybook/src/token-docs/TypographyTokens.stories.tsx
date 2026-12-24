import React, { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { BarChart } from "@handamade/psi-charts";
import "@handamade/psi-charts/styles";
import {
  Banner, Button, DescriptionItem, DescriptionList, Dialog, Field, InlineAlert, Input, PageHeading, Table, TableBody,
  TableCaption, TableCell, TableHead, TableHeaderCell, TableRow, Text, Textarea,
} from "@handamade/psi-react";

import { docTypography } from "./token-reader";

const meta: Meta = {
  title: "Tokens and Assets/Typography",
};

export default meta;

type Story = StoryObj;

export const Specimens: Story = {
  render: () => (
    <div className="psi-p-24" style={{ maxWidth: 800 }}>
      <h1
        style={{
          font: "var(--psi-text-24-32-medium)",
          color: "var(--psi-fg-primary)",
          marginBottom: "var(--psi-space-24)",
        }}
      >
        Typography Scale
      </h1>
      <p
        style={{
          color: "var(--psi-fg-secondary)",
          marginBottom: "var(--psi-space-32)",
        }}
      >
        Each combo defines font size, line height, and weight together as a
        single CSS custom property using the `font` shorthand.
      </p>
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          gap: "var(--psi-space-24)",
        }}
      >
        {docTypography.map((combo) => (
          <div
            key={combo.name}
            style={{
              display: "flex",
              alignItems: "baseline",
              gap: "var(--psi-space-24)",
              borderBottom: "1px solid var(--psi-border-neutral)",
              paddingBottom: "var(--psi-space-16)",
            }}
          >
            <div style={{ width: 200, flexShrink: 0 }}>
              <code
                style={{
                  font: "var(--psi-text-12-16-regular)",
                  fontFamily: "var(--psi-font-mono)",
                  color: "var(--psi-fg-accent)",
                  display: "block",
                }}
              >
                text-{combo.name}
              </code>
              <span
                style={{
                  font: "var(--psi-text-12-16-regular)",
                  color: "var(--psi-fg-secondary)",
                }}
              >
                {combo.fontSize}px / {combo.lineHeight}px &middot;{" "}
                {combo.weight} ({combo.cssWeight})
              </span>
            </div>
            <span
              style={{
                font: `var(--psi-text-${combo.name})`,
                color: "var(--psi-fg-primary)",
              }}
            >
              The quick brown fox jumps over the lazy dog
            </span>
          </div>
        ))}
      </div>
    </div>
  ),
};

/** Every part that draws a title, and the labels and data beside them, which
 * keep the body's font (D195). vr/fonts.interaction.spec.ts reads them back. */
function Titles() {
  const [open, setOpen] = useState(false);
  return (
    <div className="psi-p-24" style={{ display: "grid", gap: "var(--psi-space-24)", maxWidth: 720 }}>
      <PageHeading>Settlements</PageHeading>
      <Banner variant="warning" title="Cut-off is at 16:00">Orders after that settle a day later.</Banner>
      <section style={{ display: "grid", gap: "var(--psi-space-8)" }}>
        <Text as="h2" size={18} weight="medium">Open this week</Text>
        <Text>Twelve orders wait for a second approval.</Text>
        <Text as="h3" size={16} weight="medium">Waiting for the bank</Text>
        <Text as="h4" weight="medium">Two accounts</Text>
      </section>
      <InlineAlert variant="danger" title="Two orders were refused">The bank did not recognise the account number.</InlineAlert>
      <Table>
        <TableCaption detail="Rows 1 to 2 of 12">Orders by account</TableCaption>
        <TableHead>
          <TableRow>
            <TableHeaderCell>Account</TableHeaderCell>
            <TableHeaderCell>Bank</TableHeaderCell>
            <TableHeaderCell numeric>Amount</TableHeaderCell>
          </TableRow>
        </TableHead>
        <TableBody>
          <TableRow>
            <TableCell rowHeader>Harbour Fund</TableCell>
            <TableCell>Northern</TableCell>
            <TableCell numeric>1,200.00</TableCell>
          </TableRow>
          <TableRow>
            <TableCell rowHeader>Field Trust</TableCell>
            <TableCell>Union</TableCell>
            <TableCell numeric>860.50</TableCell>
          </TableRow>
        </TableBody>
      </Table>
      <BarChart
        data={{
          columns: [
            { key: "day", kind: "label" },
            { key: "settled", kind: "count" },
          ],
          rows: [{ day: "Mon", settled: 14 }, { day: "Tue", settled: 9 }, { day: "Wed", settled: 17 }],
        }}
        label="Settled by day"
        x="day"
        series={["settled"]}
      />
      <div data-testid="controls" style={{ display: "grid", gap: "var(--psi-space-12)", justifyItems: "start" }}>
        <Field label="Reference"><Input defaultValue="HF-2041" /></Field>
        <Field label="Note"><Textarea defaultValue="Call the bank first." rows={2} /></Field>
        <DescriptionList>
          <DescriptionItem term="Approver">Second desk</DescriptionItem>
        </DescriptionList>
        <Button variant="neutral" onClick={() => setOpen(true)}>Refuse all</Button>
      </div>
      <Dialog open={open} onClose={() => setOpen(false)} title="Refuse all orders?">
        <Text>They go back to the desk that raised them.</Text>
      </Dialog>
    </div>
  );
}

/** With no font set, a title is in the body's font. */
export const TitlesByDefault: Story = { render: () => <Titles /> };

/** One line in an app's own stylesheet gives every title another font. The page
 * title is in the `display` font, so it does not follow. Not on the docs page:
 * there the line would reach the other stories. */
export const HeadingFont: Story = {
  tags: ["!autodocs"],
  render: () => (
    <>
      <style>{`:root { --psi-font-heading: Georgia, "Times New Roman", serif; }`}</style>
      <Titles />
    </>
  ),
};
