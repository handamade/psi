import React from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fireEvent, userEvent, waitFor, within } from "storybook/test";
import { Tooltip } from "./Tooltip.js";
import { PointTooltip } from "./PointTooltip.js";
import { Button } from "../Button/Button.js";
import { Dialog } from "../Dialog/Dialog.js";
import { Menu } from "../Menu/Menu.js";
import { MenuItem } from "../Menu/MenuItem.js";

const meta: Meta<typeof Tooltip> = {
  title: "Components/Tooltip",
  component: Tooltip,
  argTypes: {
    placement: {
      control: "select",
      options: ["top", "bottom", "start", "end", "left", "right"],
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

/** D186: far too much text beside a trigger with no room on either side, as at
 * 400% zoom: it opens above or below and scrolls. Driven by
 * `vr/tooltip.interaction.spec.ts`. */
export const LongTextBeside: Story = {
  tags: ["no-vr"],
  render: () => (
    <div style={{ position: "fixed", insetInlineStart: 130, insetBlockStart: 116 }}>
      <Tooltip content={`${longHint} `.repeat(4)} placement="start">
        <button>Rate</button>
      </Tooltip>
    </div>
  ),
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

/** D186: a right-to-left part of a left-to-right page. "start" is on the right
 * there, "end" on the left; "left" stays left. */
export const RightToLeft: Story = {
  render: () => (
    <div dir="rtl" style={{ display: "grid", gap: "var(--psi-space-24)" }}>
      <Tooltip content="بداية" placement="start">
        <button>start</button>
      </Tooltip>
      <Tooltip content="نهاية" placement="end">
        <button>end</button>
      </Tooltip>
      <Tooltip content="يسار" placement="left">
        <button>left</button>
      </Tooltip>
    </div>
  ),
  play: async ({ canvasElement, globals }) => {
    if (!globals.vr) return;
    const canvas = within(canvasElement);
    // As in AllPlacements: raw mouseOver keeps all three open.
    for (const button of canvas.getAllByRole("button")) await fireEvent.mouseOver(button);
    await waitFor(() => expect(canvas.getAllByRole("tooltip")).toHaveLength(3));
  },
};

function DialogDemo() {
  const [open, setOpen] = React.useState(true);
  const [point, setPoint] = React.useState(false);
  return (
    <Dialog open={open} onClose={() => setOpen(false)} title="Exchange">
      <p id="rate-note">Rates change at midnight.</p>
      <Tooltip content={longHint}>
        <Button aria-describedby="rate-note">Rate</Button>
      </Tooltip>
      <div
        role="group"
        aria-label="Plot"
        tabIndex={0}
        style={{ position: "relative", inlineSize: 240, blockSize: 96, marginBlockStart: 16 }}
        onFocus={() => setPoint(true)}
        onBlur={() => setPoint(false)}
      >
        <PointTooltip open={point} x={120} y={80} onDismiss={() => setPoint(false)}>
          <span data-testid="point">12 Mar</span>
        </PointTooltip>
      </div>
    </Dialog>
  );
}

/** D186: both tooltips inside a Dialog. The first Escape hides the hint, the
 * next closes the Dialog. Driven by `vr/tooltip.interaction.spec.ts`. */
export const InADialog: StoryObj = { tags: ["no-vr"], render: () => <DialogDemo /> };

function MenuTriggerDemo() {
  const [open, setOpen] = React.useState(false);
  return (
    <Menu
      open={open}
      onClose={() => setOpen(false)}
      trigger={
        <Tooltip content="More actions">
          <Button onClick={() => setOpen((o) => !o)}>Actions</Button>
        </Tooltip>
      }
    >
      <MenuItem onSelect={() => {}}>Edit</MenuItem>
      <MenuItem onSelect={() => {}}>Duplicate</MenuItem>
    </Menu>
  );
}

/** D186: a tooltip on a menu's trigger, which keeps the menu's ARIA. Driven by
 * `vr/tooltip.interaction.spec.ts`. */
export const OnAMenuTrigger: StoryObj = { tags: ["no-vr"], render: () => <MenuTriggerDemo /> };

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
