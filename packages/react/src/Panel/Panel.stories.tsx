import React from "react";
import type { CSSProperties } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { Card } from "../Card/Card.js";
import { Panel } from "./Panel.js";

const meta: Meta<typeof Panel> = {
  title: "Components/Panel",
  component: Panel,
  argTypes: {
    padding: { control: "select", options: [16, 24] },
  },
};

export default meta;
type Story = StoryObj<typeof Panel>;

export const Default: Story = {
  args: {
    children: (
      <>
        <h3 style={{ margin: 0 }}>Elevated panel</h3>
        <p style={{ margin: 0 }}>
          The shared surface recipe: secondary background, faint hairline,
          radius 12. Dialog&apos;s panel binds the same tokens.
        </p>
      </>
    ),
  },
};

export const Padding16: Story = {
  args: { padding: 16, children: <p style={{ margin: 0 }}>Compact padding.</p> },
};

/** D189, nested corners: outer radius = inner radius + padding. A Card's 8
 * takes a 16 around it at 8px padding, and a 4 takes a 12. The panel's border is part
 * of the 8. */
const nested = (outer: 12 | 16, inner: 4 | 8) =>
  ({
    "--psi-panel-radius": `var(--psi-radius-${outer})`,
    "--psi-panel-padding": "calc(var(--psi-space-8) - var(--psi-border-width))",
    "--psi-card-radius": `var(--psi-radius-${inner})`,
    "--psi-card-bg": "var(--psi-bg-primary)",
    display: "grid",
    gap: "var(--psi-space-8)",
    inlineSize: "16rem",
  }) as CSSProperties;

export const NestedCorners: Story = {
  render: () => (
    <div style={{ display: "flex", flexWrap: "wrap", alignItems: "flex-start", gap: "var(--psi-space-24)" }}>
      <Panel style={nested(16, 8)}>
        <Card>8 inside 16</Card>
        <Card>8px between them</Card>
      </Panel>
      <Panel style={nested(12, 4)}>
        <Card>4 inside 12</Card>
        <Card>8px between them</Card>
      </Panel>
    </div>
  ),
};
