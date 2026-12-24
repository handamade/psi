import React from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { StatusTag } from "./StatusTag.js";
import { StatusGlyph } from "./StatusGlyph.js";
import { Count } from "../Count/Count.js";
import { Tag } from "../Tag/Tag.js";
import { DescriptionList } from "../DescriptionList/DescriptionList.js";
import { DescriptionItem } from "../DescriptionList/DescriptionItem.js";
import { Table } from "../Table/Table.js";
import { TableHead } from "../Table/TableHead.js";
import { TableBody } from "../Table/TableBody.js";
import { TableRow } from "../Table/TableRow.js";
import { TableCell } from "../Table/TableCell.js";
import { TableHeaderCell } from "../Table/TableHeaderCell.js";

const meta: Meta<typeof StatusTag> = {
  title: "Components/StatusTag",
  component: StatusTag,
  args: { status: "success", children: "Passed" },
  argTypes: {
    status: { control: "select", options: ["success", "warning", "danger", "neutral"] },
    size: { control: "select", options: [20, 24] },
    subtle: { control: "boolean" },
    glyph: { control: "boolean" },
  },
};
export default meta;
type Story = StoryObj<typeof StatusTag>;

const STATUSES = [
  ["success", "Passed"],
  ["warning", "Under watch"],
  ["danger", "Refused"],
  ["neutral", "Not checked"],
] as const;

const line: React.CSSProperties = { display: "flex", flexWrap: "wrap", alignItems: "center", gap: "var(--psi-space-8)" };
const stack: React.CSSProperties = { display: "grid", gap: "var(--psi-space-8)" };

/** Tinted for tables and lists, solid for one prominent status, and each
 * without its shape. */
export const Statuses: Story = {
  render: () => (
    <div style={stack}>
      {[true, false].flatMap((glyph) => [true, false].map((subtle) => (
        <div key={`${glyph}${subtle}`} style={line}>
          {STATUSES.map(([status, word]) => (
            <StatusTag key={status} status={status} subtle={subtle} glyph={glyph}>{word}</StatusTag>
          ))}
        </div>
      )))}
    </div>
  ),
};

/** 24 and 20px, tinted and solid. */
export const Sizes: Story = {
  render: () => (
    <div style={stack}>
      {([24, 20] as const).flatMap((size) => [true, false].map((subtle) => (
        <div key={`${size}${subtle}`} style={line}>
          {STATUSES.map(([status, word]) => (
            <StatusTag key={status} status={status} size={size} subtle={subtle}>{word}</StatusTag>
          ))}
        </div>
      )))}
    </div>
  ),
};

/** The shapes alone, at 12, 16 and 24px. */
export const Glyphs: Story = {
  render: () => (
    <div style={stack}>
      {[12, 16, 24].map((size) => (
        <div key={size} style={line}>
          {STATUSES.map(([status]) => <StatusGlyph key={status} status={status} size={size} />)}
        </div>
      ))}
    </div>
  ),
};

const ROW_STATES = ["At rest", "Hovered", "Selected"];

/** Every status on a row at rest, a hovered and a selected one. The hover is
 * painted, so a screenshot shows it. A subtle Tag passes AA there too. */
export const InTable: Story = {
  render: () => (
    <Table aria-label="Checks" size={40} selectable selected={new Set(["Selected"])} onSelectionChange={() => {}}>
      <TableHead>
        <TableRow>
          <TableHeaderCell>Row</TableHeaderCell>
          <TableHeaderCell>StatusTag, 20</TableHeaderCell>
          <TableHeaderCell>Tag, subtle</TableHeaderCell>
        </TableRow>
      </TableHead>
      <TableBody>
        {ROW_STATES.map((state) => (
          <TableRow
            key={state}
            rowId={state}
            selectLabel={`Select ${state}`}
            style={state === "Hovered" ? ({ "--psi-table-row-bg": "var(--psi-table-row-bg-hover)" } as React.CSSProperties) : undefined}
          >
            <TableCell>{state}</TableCell>
            <TableCell>
              <span style={line}>
                {STATUSES.map(([status, word]) => <StatusTag key={status} status={status} size={20}>{word}</StatusTag>)}
              </span>
            </TableCell>
            <TableCell>
              <span style={line}>
                {/* A shorter word, so that five tags stay on one line in CI's wider font. */}
                {STATUSES.map(([status, word]) => <Tag key={status} variant={status} subtle>{status === "warning" ? "Watch" : word}</Tag>)}
                <Tag variant="accent" subtle>New</Tag>
              </span>
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  ),
};

/** A struck tag, and labels inside a struck value: the line reaches each of
 * them. */
export const Struck: Story = {
  render: () => (
    <div style={stack}>
      <div style={line}>
        {STATUSES.map(([status, word]) => <StatusTag key={status} status={status} struck>{word}</StatusTag>)}
      </div>
      <DescriptionList>
        <DescriptionItem term="Last check" struck>
          3 May <StatusTag status="success">Passed</StatusTag> <Tag>Manual</Tag> <Count value={2} tone="attention" label="2 notes" />
        </DescriptionItem>
        <DescriptionItem term="This check">9 May <StatusTag status="danger">Refused</StatusTag></DescriptionItem>
      </DescriptionList>
    </div>
  ),
};
