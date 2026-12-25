import React, { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { Tag } from "./Tag.js";
import { Button } from "../Button/Button.js";
import { Count } from "../Count/Count.js";
import { StatusTag } from "../StatusTag/StatusTag.js";

const meta: Meta<typeof Tag> = {
  title: "Components/Tag",
  component: Tag,
  argTypes: {
    variant: {
      control: "select",
      options: ["neutral", "accent", "success", "warning", "danger"],
    },
    subtle: { control: "boolean" },
  },
};

export default meta;
type Story = StoryObj<typeof Tag>;

export const Neutral: Story = {
  args: { children: "Neutral" },
};

export const Accent: Story = {
  args: { variant: "accent", children: "Accent" },
};

export const Success: Story = {
  args: { variant: "success", children: "Success" },
};

export const Warning: Story = {
  args: { variant: "warning", children: "Warning" },
};

export const Danger: Story = {
  args: { variant: "danger", children: "Danger" },
};

export const Dismissible: Story = {
  args: {
    variant: "accent",
    children: "Removable",
    onDismiss: () => alert("Dismissed"),
  },
};

export const AllVariants: Story = {
  render: () => (
    <div style={{ display: "flex", flexWrap: "wrap", gap: "var(--psi-space-8)" }}>
      <Tag variant="neutral">Neutral</Tag>
      <Tag variant="accent">Accent</Tag>
      <Tag variant="success">Success</Tag>
      <Tag variant="warning">Warning</Tag>
      <Tag variant="danger">Danger</Tag>
    </div>
  ),
};

export const SubtleVariants: Story = {
  render: () => (
    <div style={{ display: "flex", flexWrap: "wrap", gap: "var(--psi-space-8)" }}>
      <Tag variant="neutral" subtle>Neutral</Tag>
      <Tag variant="accent" subtle>Accent</Tag>
      <Tag variant="success" subtle>Success</Tag>
      <Tag variant="warning" subtle>Warning</Tag>
      <Tag variant="danger" subtle>Danger</Tag>
    </div>
  ),
};

export const Struck: Story = {
  render: () => (
    <div style={{ display: "grid", gap: "var(--psi-space-8)" }}>
      <div style={{ display: "flex", flexWrap: "wrap", gap: "var(--psi-space-8)" }}>
        {(["neutral", "accent", "success", "warning", "danger"] as const).map((v) => (
          <Tag key={v} variant={v} struck>{v}</Tag>
        ))}
      </div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: "var(--psi-space-8)" }}>
        {(["neutral", "accent", "success", "warning", "danger"] as const).map((v) => (
          <Tag key={v} variant={v} subtle struck onDismiss={() => {}}>{v}</Tag>
        ))}
      </div>
    </div>
  ),
};

function FilterGroupDemo() {
  const [tags, setTags] = useState(["Berlin", "Paris", "Rome"]);
  return (
    <div style={{ display: "flex", flexWrap: "wrap", gap: "var(--psi-space-8)", alignItems: "center" }}>
      <Button size={24} variant="ghost" onClick={() => setTags(["Berlin", "Paris", "Rome"])}>Reset</Button>
      {tags.map((t) => (
        <Tag key={t} onDismiss={() => setTags((a) => a.filter((x) => x !== t))}>{t}</Tag>
      ))}
    </div>
  );
}

export const FilterGroup: Story = { render: () => <FilterGroupDemo /> };

const LONG = "A label that is longer than its box";
const parts = (label: string) => (
  <>
    <Tag variant="accent" subtle>{label}</Tag>
    <Tag onDismiss={() => {}}>{label}</Tag>
    <StatusTag status="success">{label}</StatusTag>
    <Count value={4} tone="attention" label="4 stuck" />
    <Count value={238} />
  </>
);
const gap = "var(--psi-space-8)";

/** D212 — as wide as its label in any layout: a block, a row, a column, a grid. */
export const OwnWidth: Story = {
  render: () => (
    <div style={{ display: "grid", gap: "var(--psi-space-24)", justifyItems: "start" }}>
      {[["Beta", 320], [LONG, 160]].map(([label, width]) => (
        <React.Fragment key={label}>
          <div data-layout="block" style={{ width }}>{parts(String(label))}</div>
          <div data-layout="row" style={{ width, display: "flex", alignItems: "center", gap }}>{parts(String(label))}</div>
          <div data-layout="column" style={{ width, display: "flex", flexDirection: "column", gap }}>{parts(String(label))}</div>
          <div data-layout="grid" style={{ width, display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap }}>{parts(String(label))}</div>
        </React.Fragment>
      ))}
    </div>
  ),
};
