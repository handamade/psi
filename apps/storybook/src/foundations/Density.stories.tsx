import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { AppShell } from "../../../../packages/react/src/AppShell/AppShell.js";
import { Button } from "../../../../packages/react/src/Button/Button.js";
import { Card } from "../../../../packages/react/src/Card/Card.js";
import { Field } from "../../../../packages/react/src/Field/Field.js";
import { FieldStack } from "../../../../packages/react/src/FieldStack/FieldStack.js";
import { IconButton } from "../../../../packages/react/src/IconButton/IconButton.js";
import { IconChartColumnBig } from "../../../../packages/react/src/icons/IconChartColumnBig.js";
import { IconScrollText } from "../../../../packages/react/src/icons/IconScrollText.js";
import { IconSearch } from "../../../../packages/react/src/icons/IconSearch.js";
import { IconShieldCheck } from "../../../../packages/react/src/icons/IconShieldCheck.js";
import { Input } from "../../../../packages/react/src/Input/Input.js";
import { NavGroup } from "../../../../packages/react/src/NavTree/NavGroup.js";
import { NavItem } from "../../../../packages/react/src/NavTree/NavItem.js";
import { NavTree } from "../../../../packages/react/src/NavTree/NavTree.js";
import { Panel } from "../../../../packages/react/src/Panel/Panel.js";
import { Segment } from "../../../../packages/react/src/SegmentedControl/Segment.js";
import { SegmentedControl } from "../../../../packages/react/src/SegmentedControl/SegmentedControl.js";
import { Select } from "../../../../packages/react/src/Select/Select.js";
import { Skeleton } from "../../../../packages/react/src/Skeleton/Skeleton.js";
import { Tab } from "../../../../packages/react/src/Tabs/Tab.js";
import { TabList } from "../../../../packages/react/src/Tabs/TabList.js";
import { TabPanel } from "../../../../packages/react/src/Tabs/TabPanel.js";
import { Tabs } from "../../../../packages/react/src/Tabs/Tabs.js";
import { Table } from "../../../../packages/react/src/Table/Table.js";
import { TableBody } from "../../../../packages/react/src/Table/TableBody.js";
import { TableCell } from "../../../../packages/react/src/Table/TableCell.js";
import { TableHead } from "../../../../packages/react/src/Table/TableHead.js";
import { TableHeaderCell } from "../../../../packages/react/src/Table/TableHeaderCell.js";
import { TableRow } from "../../../../packages/react/src/Table/TableRow.js";

/** D174 — compact density. The same components twice: left as they are, and
 * under `data-psi-density="compact"`. Nothing here sets a size except the one
 * Button that pins 32 and the Table that pins 40, which keep it in both. */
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

/** A Table that sets its size: 40 in both sections, so 40px rows and 14px
 * text under compact too, and a numeric column's tabular figures at an
 * explicit size. */
function SizedTable() {
  return (
    <Table data-testid="table-40" aria-label="Rates, size 40" size={40}>
      <TableHead>
        <TableRow>
          <TableHeaderCell>Pair</TableHeaderCell>
          <TableHeaderCell numeric>Rate</TableHeaderCell>
        </TableRow>
      </TableHead>
      <TableBody>
        <TableRow>
          <TableCell>EUR/USD</TableCell>
          <TableCell numeric>1.08442</TableCell>
        </TableRow>
        <TableRow>
          <TableCell>USD/JPY</TableCell>
          <TableCell numeric>151.377</TableCell>
        </TableRow>
      </TableBody>
    </Table>
  );
}

export const Gallery: Story = {
  render: () => (
    <div className="psi-cluster psi-gap-24" style={{ alignItems: "start", padding: 24 }}>
      <section aria-label="Default density" data-testid="default">
        <Sample />
        <SizedTable />
      </section>
      <section aria-label="Compact density" data-psi-density="compact" data-testid="compact">
        <Sample />
        <SizedTable />
        <div data-psi-density="default" data-testid="nested-default">
          <Button data-testid="nested-button">Default inside compact</Button>
        </div>
      </section>
    </div>
  ),
};

function DenseScreenDemo() {
  const [tab, setTab] = useState("deals");
  const [riskOpen, setRiskOpen] = useState(true);
  return (
    <div data-psi-density="compact">
      <AppShell
        sidebar={
          <NavTree aria-label="Desk">
            <NavItem data-testid="dense-nav-item" href="#prices" icon={<IconChartColumnBig />} current>
              Prices
            </NavItem>
            <NavItem href="#orders" icon={<IconScrollText />}>Orders</NavItem>
            <NavGroup label="Risk" icon={<IconShieldCheck />} open={riskOpen} onOpenChange={setRiskOpen}>
              <NavItem href="#limits">Limits</NavItem>
            </NavGroup>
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

/** A trading-desk screen under compact: sidebar (entries and a group, with
 * icons), tabs, a panel with a form and a table. */
export const DenseScreen: Story = { render: () => <DenseScreenDemo /> };
