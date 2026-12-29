import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { SegmentedControl } from "./SegmentedControl.js";
import type { SegmentedControlSize } from "./SegmentedControl.js";
import { Segment } from "./Segment.js";
import { Button } from "../Button/Button.js";
import { Card } from "../Card/Card.js";
import { CardAction } from "../Card/CardAction.js";
import { Count } from "../Count/Count.js";
import { Field } from "../Field/Field.js";
import { Tabs } from "../Tabs/Tabs.js";
import { TabPanel } from "../Tabs/TabPanel.js";

const meta: Meta<typeof SegmentedControl> = {
  title: "Components/SegmentedControl",
  component: SegmentedControl,
};
export default meta;
type Story = StoryObj<typeof SegmentedControl>;

/** Controlled only (D132), so every story owns the selection. */
function SettingDemo({
  labels = ["Light", "Dark", "System"],
  initial,
  size,
  fill,
  disabled = [],
  label = "Color scheme",
  overflow,
}: {
  labels?: string[];
  initial?: string;
  size?: SegmentedControlSize;
  fill?: boolean;
  disabled?: string[];
  label?: string;
  overflow?: "truncate" | "select";
}) {
  const values = labels.map((l) => l.toLowerCase());
  const [value, setValue] = useState(initial ?? values[0]);
  return (
    <SegmentedControl
      aria-label={label}
      value={value}
      onValueChange={setValue}
      size={size}
      fill={fill}
      overflow={overflow}
    >
      {labels.map((l, i) => (
        <Segment key={values[i]} value={values[i]} disabled={disabled.includes(values[i])}>
          {l}
        </Segment>
      ))}
    </SegmentedControl>
  );
}

/** On its own: a radio group for a setting that applies at once. */
export const Setting: Story = { render: () => <SettingDemo initial="system" /> };

/** The homepage's theme picker: four lowercase one-word segments. */
export const ThemePicker: Story = {
  render: () => <SettingDemo label="Theme" labels={["light", "dark", "acme", "ember"]} initial="acme" />,
};

/** Inside Tabs: the tab list, switching the TabPanels. */
export const ViewSwitch: Story = {
  render: function ViewSwitchStory() {
    const [view, setView] = useState("map");
    return (
      <Tabs value={view} onValueChange={setView}>
        <SegmentedControl aria-label="Diagram">
          <Segment value="map">Map</Segment>
          <Segment value="trace">Trace</Segment>
        </SegmentedControl>
        <TabPanel value="map">One source: tokens, components and docs from the same files.</TabPanel>
        <TabPanel value="trace">Every surface: the value traced from formula to pixel.</TabPanel>
      </Tabs>
    );
  },
};

/** 24, 32 (the default) and 40: the outer height matches a Button's. */
export const Sizes: Story = {
  render: () => (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-start", gap: "var(--psi-space-16)" }}>
      <SettingDemo size={24} />
      <SettingDemo size={32} />
      <SettingDemo size={40} />
    </div>
  ),
};

/** A disabled segment: skipped by the arrows, shown in fg-disabled. */
export const WithDisabledSegment: Story = {
  render: () => <SettingDemo label="Theme" labels={["light", "dark", "acme", "ember"]} disabled={["acme"]} />,
};

/** fill: the width of the container, shared equally. */
export const Fill: Story = {
  render: () => (
    <div style={{ width: "480px" }}>
      <SettingDemo fill initial="dark" />
    </div>
  ),
};

/** A 320px phone less 16px gutters: four segments fit at 32 and 40; long labels truncate. */
export const Narrow: Story = {
  render: () => (
    <div style={{ width: "288px", display: "flex", flexDirection: "column", alignItems: "flex-start", gap: "var(--psi-space-16)" }}>
      <SettingDemo label="Theme" labels={["light", "dark", "acme", "ember"]} />
      <SettingDemo label="Theme" labels={["light", "dark", "acme", "ember"]} size={40} />
      <SettingDemo label="Theme" labels={["light", "dark", "acme", "ember"]} fill />
      <SettingDemo label="Range" labels={["Last 7 days", "Last 30 days", "This quarter", "All time"]} />
    </div>
  ),
};

const RANGE = ["Last 7 days", "Last 30 days", "This quarter", "All time"];

/** overflow="select" (D170): when the labels no longer fit their container,
 * the whole control becomes a Select of the same options, value and name. At
 * 480px the pill fits; at 320px and 200px the Select stands in, at sizes 32
 * and 24; with fill it takes the whole width. */
export const OverflowSelect: Story = {
  render: () => (
    <div style={{ display: "flex", flexDirection: "column", gap: "var(--psi-space-16)" }}>
      {[480, 320].map((w) => (
        <div key={w} style={{ width: `${w}px` }}>
          <SettingDemo label="Range" labels={RANGE} overflow="select" initial="this quarter" />
        </div>
      ))}
      <div style={{ width: "200px" }}>
        <SettingDemo label="Range" labels={RANGE} overflow="select" size={24} />
      </div>
      <div style={{ width: "240px" }}>
        <SettingDemo label="Range" labels={RANGE} overflow="select" fill />
      </div>
    </div>
  ),
};

/** `hidden` takes the control away with the space it held, in every form
 * (D182). The one that collapses measures its labels when it is shown. */
export const Hidden: Story = {
  render: function Render() {
    const [hidden, setHidden] = useState(true);
    const [value, setValue] = useState("7d");
    const control = (overflow: "truncate" | "select", label: string) => (
      <SegmentedControl aria-label={label} overflow={overflow} hidden={hidden} value={value} onValueChange={setValue}>
        <Segment value="7d">Last 7 days</Segment>
        <Segment value="30d">Last 30 days</Segment>
        <Segment value="all">All time</Segment>
      </SegmentedControl>
    );
    return (
      <>
        <Button size={32} onClick={() => setHidden((h) => !h)}>
          {hidden ? "Show" : "Hide"}
        </Button>
        <div data-testid="truncate">{control("truncate", "Truncates")}</div>
        <div data-testid="fits">{control("select", "Fits")}</div>
        <div data-testid="collapses" style={{ inlineSize: 180 }}>
          {control("select", "Collapses")}
        </div>
      </>
    );
  },
};

/** Labels that change while the control is a Select (D170): it measures them
 * again and keeps focus. Each pick in the first raises its counts, and it
 * stays a Select; "Short names" in the second makes its labels fit, and focus
 * moves to the selected segment. */
export const LabelsChange: Story = {
  render: function Render() {
    const [status, setStatus] = useState("open");
    const [count, setCount] = useState(1);
    const [names, setNames] = useState("full");
    const full = names === "full";
    return (
      <div style={{ inlineSize: 180, display: "flex", flexDirection: "column", gap: "var(--psi-space-16)" }}>
        <SegmentedControl
          aria-label="Status"
          overflow="select"
          value={status}
          onValueChange={(v) => {
            setStatus(v);
            setCount((c) => c + 1);
          }}
        >
          <Segment value="open">{`Open issues ${count}`}</Segment>
          <Segment value="closed">{`Closed issues ${count}`}</Segment>
        </SegmentedControl>
        <SegmentedControl aria-label="Weekdays" overflow="select" value={names} onValueChange={setNames}>
          <Segment value="full">{full ? "Full names" : "Full"}</Segment>
          <Segment value="short">{full ? "Short names" : "Short"}</Segment>
        </SegmentedControl>
      </div>
    );
  },
};

/** D191: a setting in a form row. The Field names and describes the control,
 * also once it is a Select (the second one). */
export const InAField: Story = {
  render: () => (
    <div style={{ display: "grid", gap: "var(--psi-space-24)" }}>
      <Field label="Range" description="How far back the report goes.">
        <SettingDemo label="Unused" labels={RANGE} overflow="select" initial="this quarter" />
      </Field>
      <div style={{ inlineSize: 240 }}>
        <Field label="Range, narrow" error="This range has no data.">
          <SettingDemo label="Unused" labels={RANGE} overflow="select" initial="this quarter" />
        </Field>
      </div>
    </div>
  ),
};

/** D213: a `Count` after a label, as on a Tab. The label is cut and the count is
 * not, and a Select's options say it too. */
export const WithCounts: Story = {
  render: function WithCountsStory() {
    const [status, setStatus] = useState("all");
    const control = (label: string, overflow?: "select") => (
      <SegmentedControl aria-label={label} value={status} onValueChange={setStatus} overflow={overflow}>
        <Segment value="all" count={<Count value={1240} />}>All</Segment>
        <Segment value="blocked" count={<Count value={4} tone="attention" />}>Blocked by review</Segment>
        <Segment value="closed" count={<Count value={0} />} disabled>Closed</Segment>
      </SegmentedControl>
    );
    return (
      <div style={{ display: "grid", gap: "var(--psi-space-16)" }}>
        {control("Status")}
        <div style={{ inlineSize: 240 }}>{control("Status, narrow")}</div>
        <div style={{ inlineSize: 200 }}>{control("Status, as a select", "select")}</div>
      </div>
    );
  },
};

/** D230: in a card that can be pressed, which raises what else can be pressed in it. */
export const InAPressableCard: Story = {
  tags: ["no-vr"],
  render: () => (
    <Card style={{ inlineSize: 320 }}>
      <CardAction onClick={() => {}}>Sales</CardAction>
      <SettingDemo label="Range" labels={["Day", "Week", "Month"]} />
    </Card>
  ),
};
