import React from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { Link } from "../Link/Link.js";
import { Stack } from "../Stack/Stack.js";
import { Card } from "./Card.js";

const meta: Meta<typeof Card> = {
  title: "Components/Card",
  component: Card,
  argTypes: {
    variant: {
      control: "select",
      options: ["stacked", "featured"],
    },
    edge: { control: "select", options: ["solid", "dashed"] },
    hoverLift: { control: "boolean" },
  },
};

export default meta;
type Story = StoryObj<typeof Card>;

// Neutral inline placeholder — avoids network flakiness in the static build.
function MediaPlaceholder({ height = 160 }: { height?: number }) {
  return (
    <div
      style={{
        background: "var(--psi-fill-neutral4)",
        height,
        width: "100%",
      }}
    />
  );
}

export const Stacked: Story = {
  args: {
    variant: "stacked",
    media: <MediaPlaceholder />,
    children: (
      <>
        <h3 style={{ margin: 0 }}>Stacked card</h3>
        <p style={{ margin: 0 }}>
          Media sits above the body; the whole thing flows top to bottom.
        </p>
      </>
    ),
  },
};

export const Featured: Story = {
  args: {
    variant: "featured",
    media: <MediaPlaceholder height={240} />,
    children: (
      <>
        <h3 style={{ margin: 0 }}>Featured card</h3>
        <p style={{ margin: 0 }}>
          Media sits beside the body (~1.6fr/1fr) and stacks when the card
          itself is under 640px.
        </p>
      </>
    ),
  },
};

export const HoverLift: Story = {
  args: {
    variant: "stacked",
    hoverLift: true,
    media: <MediaPlaceholder />,
    children: (
      <>
        <h3 style={{ margin: 0 }}><Link href="#release">Hover me, or tab to me</Link></h3>
        <p style={{ margin: 0 }}>
          Lifts on hover: translateY(-6px) over --psi-duration-350.
        </p>
      </>
    ),
  },
};

/** D193: a featured card in a 360px column stacks, however wide the window is. */
export const FeaturedInAColumn: Story = {
  ...Featured,
  decorators: [(Story) => <div style={{ inlineSize: 360 }}><Story /></div>],
};

/** D193: a dashed edge for something planned, missing or empty, with the state
 * in words too. */
export const Edges: Story = {
  render: () => (
    <Stack gap={16}>
      <Card>Booked</Card>
      <Card edge="dashed">Not booked yet</Card>
    </Stack>
  ),
};
