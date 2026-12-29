import { useRef, useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { Tabs } from "./Tabs.js";
import type { TabsHandle } from "./Tabs.js";
import { TabList } from "./TabList.js";
import { Tab } from "./Tab.js";
import { TabPanel } from "./TabPanel.js";
import { Count } from "../Count/Count.js";
import { TabsBar } from "./TabsBar.js";
import { SegmentedControl } from "../SegmentedControl/SegmentedControl.js";
import { Segment } from "../SegmentedControl/Segment.js";
import { Text } from "../Text/Text.js";
import { Button } from "../Button/Button.js";

const meta: Meta<typeof Tabs> = { title: "Components/Tabs", component: Tabs };
export default meta;
type Story = StoryObj<typeof Tabs>;

/** Tabs is controlled-only (D67), so every story owns the selection. */
function Demo({
  orientation,
  withDisabled = false,
  count = 3,
  initial = 0,
}: {
  orientation?: "horizontal" | "vertical";
  withDisabled?: boolean;
  count?: number;
  initial?: number;
}) {
  const labels = ["All", "Uncategorised", "This month", "Flagged", "Transfers", "Fees", "Refunds"];
  const values = labels.map((l) => l.toLowerCase().replace(/\s+/g, "-"));
  const [value, setValue] = useState(values[initial]);

  return (
    <Tabs value={value} onValueChange={setValue} orientation={orientation}>
      <TabList aria-label="Saved views">
        {labels.slice(0, count).map((label, i) => (
          <Tab key={values[i]} value={values[i]} disabled={withDisabled && i === 1}>
            {label}
          </Tab>
        ))}
      </TabList>
      {labels.slice(0, count).map((label, i) => (
        <TabPanel key={values[i]} value={values[i]}>
          {label} — 40 transactions.
        </TabPanel>
      ))}
    </Tabs>
  );
}

export const Horizontal: Story = { render: () => <Demo /> };
export const Vertical: Story = { render: () => <Demo orientation="vertical" /> };
export const WithDisabledTab: Story = { render: () => <Demo withDisabled /> };
export const ManyTabs: Story = { render: () => <Demo count={7} /> };

function BarDemo({ list }: { list: "tabs" | "segments" }) {
  const [value, setValue] = useState("chart");
  return (
    <div style={{ inlineSize: 480 }}>
      <Tabs value={value} onValueChange={setValue}>
        <TabsBar>
          <Text as="h3" size={14} weight="medium">Spending</Text>
          {list === "tabs" ? (
            <TabList aria-label="Spending: view">
              <Tab value="chart">Chart</Tab>
              <Tab value="table">Table</Tab>
            </TabList>
          ) : (
            <SegmentedControl aria-label="Spending: view" size={24}>
              <Segment value="chart">Chart</Segment>
              <Segment value="table">Table</Segment>
            </SegmentedControl>
          )}
        </TabsBar>
        <TabPanel value="chart">The chart.</TabPanel>
        <TabPanel value="table">The table.</TabPanel>
      </Tabs>
    </div>
  );
}

/** A title and a segmented Chart/Table switch in one row. */
export const BarWithSegments: Story = { render: () => <BarDemo list="segments" /> };

/** A TabList in a bar: the rule runs the bar's width, under the title too. */
export const BarWithTabList: Story = { render: () => <BarDemo list="tabs" /> };

/** Tabs that do not fit scroll sideways in one row, and the end that hides
 * tabs fades (D182). The selected tab is in view from the start. */
export const Overflowing: Story = {
  render: () => (
    <div style={{ display: "grid", gap: 32, inlineSize: 360 }}>
      <Demo count={7} />
      <Demo count={7} initial={3} />
      <Demo count={7} initial={6} />
    </div>
  ),
};

/** In a bar, the list takes a line of its own and then scrolls. */
export const BarOverflowing: Story = {
  render: () => (
    <div style={{ inlineSize: 320 }}>
      <Tabs value="flagged" onValueChange={() => {}}>
        <TabsBar>
          <Text as="h3" size={14} weight="medium">Transactions</Text>
          <TabList aria-label="Transactions: view">
            {["All", "Uncategorised", "This month", "Flagged", "Transfers"].map((l) => (
              <Tab key={l} value={l.toLowerCase()}>{l}</Tab>
            ))}
          </TabList>
        </TabsBar>
        <TabPanel value="flagged">The flagged ones.</TabPanel>
      </Tabs>
    </div>
  ),
};

function Nested({ outer }: { outer: "horizontal" | "vertical" }) {
  const inner = outer === "vertical" ? "horizontal" : "vertical";
  const [value, setValue] = useState("one");
  return (
    <Tabs value="account" onValueChange={() => {}} orientation={outer}>
      <TabList aria-label={`Outer ${outer}`}>
        <Tab value="account">Account</Tab>
        <Tab value="billing">Billing</Tab>
      </TabList>
      <TabPanel value="account">
        <Tabs value={value} onValueChange={setValue} orientation={inner}>
          <TabList aria-label={`Inner ${inner}`}>
            <Tab value="one">Profile</Tab>
            <Tab value="two">Security</Tab>
          </TabList>
          <TabPanel value="one">Name and photo.</TabPanel>
          <TabPanel value="two">Password.</TabPanel>
        </Tabs>
      </TabPanel>
      <TabPanel value="billing">Billing.</TabPanel>
    </Tabs>
  );
}

/** Each tab set draws in its own orientation (D182). */
export const NestedOrientations: Story = {
  render: () => (
    <div style={{ display: "grid", gap: 32 }}>
      <Nested outer="vertical" />
      <Nested outer="horizontal" />
    </div>
  ),
};

function FocusDemo() {
  const tabs = useRef<TabsHandle>(null);
  const [value, setValue] = useState("details");
  return (
    <div style={{ display: "grid", gap: 16, justifyItems: "start", inlineSize: 280 }}>
      <Button
        size={32}
        onClick={() => {
          setValue("documents");
          tabs.current?.focusTab("documents");
        }}
      >
        Go to the missing document
      </Button>
      <div style={{ inlineSize: "100%" }}>
        <Tabs value={value} onValueChange={setValue} handleRef={tabs}>
          <TabList aria-label="Application">
            {["Details", "Address", "Contacts", "Documents"].map((l) => (
              <Tab key={l} value={l.toLowerCase()}>{l}</Tab>
            ))}
          </TabList>
          {["Details", "Address", "Contacts", "Documents"].map((l) => (
            <TabPanel key={l} value={l.toLowerCase()}>{l}</TabPanel>
          ))}
        </Tabs>
      </div>
    </div>
  );
}

/** `handleRef` moves focus to a tab by its value (D182). */
export const FocusByValue: Story = { render: () => <FocusDemo /> };

function CountsDemo({ orientation }: { orientation?: "horizontal" | "vertical" }) {
  const [value, setValue] = useState("all");
  return (
    <Tabs value={value} onValueChange={setValue} orientation={orientation}>
      <TabList aria-label={`Cards ${orientation ?? ""}`}>
        <Tab value="all" count={<Count value={1204} />}>All</Tab>
        <Tab value="blocked" href="#blocked" count={<Count value={4} tone="attention" label="4 to check" />}>Blocked</Tab>
        <Tab value="closed" count={<Count value={31} />} disabled>Closed</Tab>
      </TabList>
      <TabPanel value="all">Every card.</TabPanel>
      <TabPanel value="blocked">The blocked ones.</TabPanel>
      <TabPanel value="closed">The closed ones.</TabPanel>
    </Tabs>
  );
}

/** A count after a tab's label (D204), across, down and in compact density. */
export const WithCounts: Story = {
  render: () => (
    <div style={{ display: "grid", gap: 32 }}>
      <CountsDemo />
      <CountsDemo orientation="vertical" />
      <div data-psi-density="compact"><CountsDemo /></div>
    </div>
  ),
};

function LinksDemo() {
  const [value, setValue] = useState("overview");
  return (
    <Tabs value={value} onValueChange={setValue}>
      <TabList aria-label="Account">
        <Tab value="overview" href="#overview">Overview</Tab>
        <Tab value="billing"><a href="#billing">Billing</a></Tab>
        <Tab value="members" href="#members" disabled>Members</Tab>
        <Tab value="log">Log</Tab>
      </TabList>
      <TabPanel value="overview">Your plan and usage.</TabPanel>
      <TabPanel value="billing" lazy><a href="#invoice">The last invoice</a></TabPanel>
      <TabPanel value="members">Members.</TabPanel>
      <TabPanel value="log" lazy>What happened.</TabPanel>
    </Tabs>
  );
}

/** Tabs that are links (D204), the first three, look like the last, a button.
 * The panel of Billing holds a link, so it is not a Tab stop itself. */
export const Links: Story = { render: () => <LinksDemo /> };

function OpenFilesDemo() {
  const [files, setFiles] = useState([
    { id: 1, name: "Budget" },
    { id: 2, name: "Invoices" },
    { id: 3, name: "Year plan" },
  ]);
  const [value, setValue] = useState("Budget");
  const add = () => {
    const id = Math.max(0, ...files.map((file) => file.id)) + 1;
    setFiles([...files, { id, name: `Draft ${id}` }]);
    setValue(`Draft ${id}`);
  };
  const close = () => {
    const left = files.filter((file) => file.name !== value);
    setFiles(left);
    setValue(left.at(-1)?.name ?? "");
  };
  const rename = () => {
    setFiles(files.map((file) => (file.name === value ? { ...file, name: `${value}, final` } : file)));
    setValue(`${value}, final`);
  };
  return (
    <div style={{ display: "grid", gap: 16, inlineSize: 480 }}>
      <div style={{ display: "flex", gap: 8 }}>
        <Button size={32} onClick={add}>Add a file</Button>
        <Button size={32} onClick={close}>Close the file</Button>
        <Button size={32} onClick={rename}>Rename the file</Button>
      </div>
      <Tabs value={value} onValueChange={setValue}>
        <TabList aria-label="Files">
          {files.map(({ id, name }) => <Tab key={id} value={name}>{name}</Tab>)}
        </TabList>
        {files.map(({ id, name }) => <TabPanel key={id} value={name}>{name}.</TabPanel>)}
      </Tabs>
    </div>
  );
}

/** Tabs that come, go and get another name (D230): the line travels only between two
 * tabs that are both there. */
export const OpenFiles: Story = { tags: ["no-vr"], render: () => <OpenFilesDemo /> };
