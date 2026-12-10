import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { Button } from "../Button/Button.js";
import { AppShell } from "../AppShell/AppShell.js";
import { NavBar } from "../NavBar/NavBar.js";
import { Text } from "../Text/Text.js";
import { Split } from "./Split.js";
import { SplitPane } from "./SplitPane.js";

const meta: Meta<typeof Split> = {
  title: "Components/Split",
  component: Split,
  // A Split fills its container's block size, so the stories get one; a story
  // that brings its own frame sets `parameters.ownFrame`.
  decorators: [(Story, { parameters }) => (parameters.ownFrame ? <Story /> : <div style={{ blockSize: 320 }}><Story /></div>)],
};

export default meta;
type Story = StoryObj<typeof Split>;

const Body = ({ children }: { children: string }) => <div style={{ padding: 16 }}><Text>{children}</Text></div>;

/** Side by side, the first pane at 40%. */
export const Horizontal: Story = {
  render: () => (
    <Split orientation="horizontal" label="Resize orders and detail" defaultSize={40}>
      <SplitPane label="Orders"><Body>Orders</Body></SplitPane>
      <SplitPane label="Detail"><Body>Detail</Body></SplitPane>
    </Split>
  ),
};

/** One above the other. */
export const Vertical: Story = {
  render: () => (
    <Split orientation="vertical" label="Resize chart and table">
      <SplitPane label="Chart"><Body>Chart</Body></SplitPane>
      <SplitPane label="Table"><Body>Table</Body></SplitPane>
    </Split>
  ),
};

/** A third pane is a Split in an unnamed SplitPane. */
export const Nested: Story = {
  render: () => (
    <Split orientation="horizontal" label="Resize positions and the right side" defaultSize={55}>
      <SplitPane label="Positions"><Body>Positions</Body></SplitPane>
      <SplitPane>
        <Split orientation="vertical" label="Resize prices and charts" defaultSize={40}>
          <SplitPane label="Prices"><Body>Prices</Body></SplitPane>
          <SplitPane label="Charts"><Body>Charts</Body></SplitPane>
        </Split>
      </SplitPane>
    </Split>
  ),
};

/** The first pane collapsed: the handle stays at the edge. */
export const Collapsed: Story = {
  render: () => (
    <Split orientation="horizontal" label="Resize orders and detail" defaultSize={0}>
      <SplitPane label="Orders" collapsible><Body>Orders</Body></SplitPane>
      <SplitPane label="Detail"><Body>Detail</Body></SplitPane>
    </Split>
  ),
};

/** In an AppShell whose main has no padding. F6 moves between the header and the three panes. */
export const InAppShell: Story = {
  parameters: { ownFrame: true },
  render: () => (
    <AppShell
      header={<NavBar fluid brand={<strong>Desk</strong>} />}
      style={{ blockSize: 360, ["--psi-app-shell-main-padding-inline" as string]: "0", ["--psi-app-shell-main-padding-block" as string]: "0" }}
    >
      <Split orientation="horizontal" label="Resize positions and the right side" defaultSize={55}>
        <SplitPane label="Positions"><Body>Positions</Body></SplitPane>
        <SplitPane>
          <Split orientation="vertical" label="Resize prices and charts" defaultSize={40}>
            <SplitPane label="Prices"><Body>Prices</Body></SplitPane>
            <SplitPane label="Charts"><Body>Charts</Body></SplitPane>
          </Split>
        </SplitPane>
      </Split>
    </AppShell>
  ),
};

const CollapseDemo = () => {
  const [size, setSize] = useState(40);
  return (
    <div style={{ display: "grid", gap: 12 }}>
      <Button onClick={() => setSize(0)}>Collapse orders</Button>
      <div style={{ blockSize: 240 }}>
        <Split orientation="horizontal" label="Resize orders and detail" size={size} onSizeChange={setSize}>
          <SplitPane label="Orders" collapsible>
            <div style={{ padding: 16 }}><Button>Cancel order</Button></div>
          </SplitPane>
          <SplitPane label="Detail"><Body>Detail</Body></SplitPane>
        </Split>
      </div>
    </div>
  );
};

/** The app collapses the first pane through a controlled `size`; focus inside it moves to the handle. */
export const CollapseFromApp: Story = { render: () => <CollapseDemo /> };
