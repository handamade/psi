import React from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fireEvent, userEvent, waitFor, within } from "storybook/test";
import { Tooltip } from "./Tooltip.js";
import { PointTooltip } from "./PointTooltip.js";

const meta: Meta<typeof Tooltip> = {
  title: "Components/Tooltip",
  component: Tooltip,
  argTypes: {
    placement: {
      control: "select",
      options: ["top", "bottom", "left", "right"],
    },
  },
  decorators: [
    (Story) => (
      <div style={{ padding: 80, display: "flex", justifyContent: "center" }}>
        <Story />
      </div>
    ),
  ],
};

export default meta;
type Story = StoryObj<typeof Tooltip>;

// The bubble only exists while hovered/focused. The VR runner opens it via
// this play fn so screenshots capture the bubble — but only under the `vr`
// global it passes in its URL; interactively, tooltips start closed like in
// any real app (HAN-39).
const showOnHover: Story["play"] = async ({ canvasElement, globals }) => {
  if (!globals.vr) return;
  const canvas = within(canvasElement);
  await userEvent.hover(canvas.getByRole("button"));
  // Opening waits out the 150ms WCAG 1.4.13 hover delay.
  await waitFor(() => expect(canvas.getByRole("tooltip")).toBeVisible());
};

export const Top: Story = {
  args: {
    content: "Top tooltip",
    placement: "top",
    children: <button>Hover me</button>,
  },
  play: showOnHover,
};

export const Bottom: Story = {
  args: {
    content: "Bottom tooltip",
    placement: "bottom",
    children: <button>Hover me</button>,
  },
  play: showOnHover,
};

export const Left: Story = {
  args: {
    content: "Left tooltip",
    placement: "left",
    children: <button>Hover me</button>,
  },
  play: showOnHover,
};

export const Right: Story = {
  args: {
    content: "Right tooltip",
    placement: "right",
    children: <button>Hover me</button>,
  },
  play: showOnHover,
};

export const AllPlacements: Story = {
  render: () => (
    <div style={{ display: "flex", gap: "var(--psi-space-32)" }}>
      <Tooltip content="Top" placement="top">
        <button>Top</button>
      </Tooltip>
      <Tooltip content="Bottom" placement="bottom">
        <button>Bottom</button>
      </Tooltip>
      <Tooltip content="Left" placement="left">
        <button>Left</button>
      </Tooltip>
      <Tooltip content="Right" placement="right">
        <button>Right</button>
      </Tooltip>
    </div>
  ),
  play: async ({ canvasElement, globals }) => {
    if (!globals.vr) return;
    const canvas = within(canvasElement);
    // userEvent.hover would un-hover the previous trigger and close its bubble;
    // raw mouseOver events (never followed by mouseOut) keep all four open.
    for (const button of canvas.getAllByRole("button")) {
      await fireEvent.mouseOver(button);
    }
    await waitFor(() => expect(canvas.getAllByRole("tooltip")).toHaveLength(4));
  },
};

const longHint =
  "The exchange rate is the one of the booking day, so the amount in euros can differ from the card statement.";

/** D186: a trigger in the window's corner. The hint wraps at 280px, opens
 * below because there is no room above, and stays inside the window. */
export const LongTextNearAnEdge: Story = {
  render: () => (
    <div style={{ position: "fixed", insetInlineStart: 8, insetBlockStart: 8 }}>
      <Tooltip content={longHint}>
        <button>Rate</button>
      </Tooltip>
    </div>
  ),
  play: showOnHover,
};

/** D186: a trigger at the top of a box that scrolls. The box does not cut the
 * hint, which is in the top layer. */
export const InAScrollingBox: Story = {
  render: () => (
    <div
      data-testid="scroller"
      style={{ inlineSize: 320, blockSize: 120, overflow: "auto", outline: "1px dashed currentColor" }}
    >
      <div style={{ blockSize: 400, paddingInlineStart: 16 }}>
        <Tooltip content="Booked on 12 March">
          <button>Hover me</button>
        </Tooltip>
      </div>
    </div>
  ),
  play: showOnHover,
};

/** PointTooltip at three points of a 320px plot: centred, and clamped at
 * each edge. The dots mark the points. */
export const AtAPoint: StoryObj = {
  render: () => (
    <div style={{ display: "grid", gap: 24 }}>
      {[160, 8, 312].map((x) => (
        <div key={x} style={{ position: "relative", inlineSize: 320, blockSize: 96, outline: "1px dashed currentColor" }}>
          <span style={{ position: "absolute", left: x - 3, top: 61, inlineSize: 6, blockSize: 6, borderRadius: 3, background: "currentColor" }} />
          <PointTooltip open x={x} y={64}>
            <strong>12 Mar</strong>
            <span>Spending €84</span>
          </PointTooltip>
        </div>
      ))}
    </div>
  ),
};

/** placement="bottom" for a point near the top of the plot. */
export const AtAPointBelow: StoryObj = {
  render: () => (
    <div style={{ position: "relative", inlineSize: 320, blockSize: 96, outline: "1px dashed currentColor" }}>
      <PointTooltip open x={160} y={16} placement="bottom">
        <strong>12 Mar</strong>
        <span>Spending €84</span>
      </PointTooltip>
    </div>
  ),
};
