import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { AppShell } from "../AppShell/AppShell.js";
import { Button } from "../Button/Button.js";
import { Card } from "../Card/Card.js";
import { Field } from "../Field/Field.js";
import { FieldStack } from "../FieldStack/FieldStack.js";
import { IconButton } from "../IconButton/IconButton.js";
import { IconSearch } from "../icons/IconSearch.js";
import { Input } from "../Input/Input.js";
import { NavItem } from "../NavTree/NavItem.js";
import { NavTree } from "../NavTree/NavTree.js";
import { Panel } from "../Panel/Panel.js";
import { Segment } from "../SegmentedControl/Segment.js";
import { SegmentedControl } from "../SegmentedControl/SegmentedControl.js";
import { Select } from "../Select/Select.js";
import { Skeleton } from "../Skeleton/Skeleton.js";
import { Tab } from "../Tabs/Tab.js";
import { TabList } from "../Tabs/TabList.js";
import { TabPanel } from "../Tabs/TabPanel.js";
import { Tabs } from "../Tabs/Tabs.js";
import { Table } from "../Table/Table.js";
import { TableBody } from "../Table/TableBody.js";
import { TableCell } from "../Table/TableCell.js";
import { TableHead } from "../Table/TableHead.js";
import { TableHeaderCell } from "../Table/TableHeaderCell.js";
import { TableRow } from "../Table/TableRow.js";

/** D174 — compact density. The same components twice: left as they are, and
 * under `data-psi-density="compact"`. Nothing here sets a size except the one
 * Button that pins 32, which stays 32 in both. */
const meta: Meta = { title: "Foundations/Density", parameters: { layout: "fullscreen" } };
export default meta;
type Story = StoryObj;

/** The test ids are what the density measurement reads (D174). */
function Sample() {
  const [type, setType] = useState("ioc");
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set());
  return (
    <div className="psi-stack psi-gap-12">
      <div className="psi-cluster psi-gap-8">
        <Button data-testid="button">Place bid</Button>
        <Button data-testid="button-32" size={32}>Size 32</Button>
        <IconButton data-testid="icon-button" aria-label="Search"><IconSearch /></IconButton>
        <SegmentedControl data-testid="segmented" aria-label="Type" value={type} onValueChange={setType}>
          <Segment value="ioc">IOC</Segment>
          <Segment value="gtc">GTC</Segment>
        </SegmentedControl>
      </div>
      <FieldStack>
        <Field label="Amount"><Input data-testid="input" defaultValue="5m" /></Field>
        <Field label="Pair"><Select data-testid="select"><option>EUR/USD</option></Select></Field>
      </FieldStack>
      <Table
        data-testid="table"
        aria-label="Deals"
        selectable
        selected={selected}
        onSelectionChange={setSelected}
      >
        <TableHead>
          <TableRow>
            <TableHeaderCell>Pair</TableHeaderCell>
            <TableHeaderCell numeric>Rate</TableHeaderCell>
          </TableRow>
        </TableHead>
        <TableBody>
          <TableRow rowId="1" selectLabel="Select EUR/USD">
            <TableCell>EUR/USD</TableCell>
            <TableCell numeric>1.08442</TableCell>
          </TableRow>
          <TableRow rowId="2" selectLabel="Select USD/JPY">
            <TableCell>USD/JPY</TableCell>
            <TableCell numeric>151.377</TableCell>
          </TableRow>
        </TableBody>
      </Table>
      <Skeleton data-testid="skeleton" variant="block" />
      <Card data-testid="card">Card</Card>
    </div>
  );
}

export const Gallery: Story = {
  render: () => (
    <div className="psi-cluster psi-gap-24" style={{ alignItems: "start", padding: 24 }}>
      <section aria-label="Default density" data-testid="default">
        <Sample />
      </section>
      <section aria-label="Compact density" data-psi-density="compact" data-testid="compact">
        <Sample />
        <div data-psi-density="default" data-testid="nested-default">
          <Button data-testid="nested-button">Default inside compact</Button>
        </div>
      </section>
    </div>
  ),
};

function DenseScreenDemo() {
  const [tab, setTab] = useState("deals");
  return (
    <div data-psi-density="compact">
      <AppShell
        sidebar={
          <NavTree aria-label="Desk">
            <NavItem data-testid="dense-nav-item" href="#prices" current>Prices</NavItem>
            <NavItem href="#orders">Orders</NavItem>
          </NavTree>
        }
      >
        <div className="psi-stack psi-gap-8">
          <Tabs value={tab} onValueChange={setTab}>
            <TabList aria-label="Book">
              <Tab
                value="deals"
                ref={(el) => el?.setAttribute("data-testid", "dense-tab")}
              >
                Deals
              </Tab>
              <Tab value="positions">Positions</Tab>
            </TabList>
            <TabPanel value="deals">Open deals.</TabPanel>
            <TabPanel value="positions">Open positions.</TabPanel>
          </Tabs>
          <Panel data-testid="dense-panel">
            <Sample />
            <Card data-testid="dense-card">Settled today</Card>
          </Panel>
        </div>
      </AppShell>
    </div>
  );
}

/** A trading-desk screen under compact: sidebar, tabs, a panel with a form and
 * a table. */
export const DenseScreen: Story = { render: () => <DenseScreenDemo /> };
