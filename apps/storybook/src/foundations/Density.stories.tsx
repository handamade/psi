import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { BarChart } from "../../../../packages/charts/src/BarChart/BarChart";
import { ChartTable } from "../../../../packages/charts/src/ChartTable/ChartTable";
import { LineChart } from "../../../../packages/charts/src/LineChart/LineChart";
import { Stat } from "../../../../packages/charts/src/Stat/Stat";
import type { TypedTable } from "../../../../packages/charts/src/types";
import { AppShell } from "../../../../packages/react/src/AppShell/AppShell.js";
import { Banner } from "../../../../packages/react/src/Banner/Banner.js";
import { Button } from "../../../../packages/react/src/Button/Button.js";
import { Card } from "../../../../packages/react/src/Card/Card.js";
import { Combobox } from "../../../../packages/react/src/Combobox/Combobox.js";
import { CursorPagination } from "../../../../packages/react/src/CursorPagination/CursorPagination.js";
import { Dialog } from "../../../../packages/react/src/Dialog/Dialog.js";
import { Field } from "../../../../packages/react/src/Field/Field.js";
import { FieldStack } from "../../../../packages/react/src/FieldStack/FieldStack.js";
import { Grid } from "../../../../packages/react/src/Grid/Grid.js";
import { IconButton } from "../../../../packages/react/src/IconButton/IconButton.js";
import { IconChartColumnBig } from "../../../../packages/react/src/icons/IconChartColumnBig.js";
import { IconScrollText } from "../../../../packages/react/src/icons/IconScrollText.js";
import { IconSearch } from "../../../../packages/react/src/icons/IconSearch.js";
import { IconShieldCheck } from "../../../../packages/react/src/icons/IconShieldCheck.js";
import { InlineAlert } from "../../../../packages/react/src/InlineAlert/InlineAlert.js";
import { Input } from "../../../../packages/react/src/Input/Input.js";
import { Menu } from "../../../../packages/react/src/Menu/Menu.js";
import { MenuCheckboxItem } from "../../../../packages/react/src/Menu/MenuCheckboxItem.js";
import { MenuItem } from "../../../../packages/react/src/Menu/MenuItem.js";
import { MenuRadioGroup } from "../../../../packages/react/src/Menu/MenuRadioGroup.js";
import { MenuRadioItem } from "../../../../packages/react/src/Menu/MenuRadioItem.js";
import { MenuSeparator } from "../../../../packages/react/src/Menu/MenuSeparator.js";
import { MenuText } from "../../../../packages/react/src/Menu/MenuText.js";
import { NavBar } from "../../../../packages/react/src/NavBar/NavBar.js";
import { NavGroup } from "../../../../packages/react/src/NavTree/NavGroup.js";
import { NavItem } from "../../../../packages/react/src/NavTree/NavItem.js";
import { NavTree } from "../../../../packages/react/src/NavTree/NavTree.js";
import { Pagination } from "../../../../packages/react/src/Pagination/Pagination.js";
import { Panel } from "../../../../packages/react/src/Panel/Panel.js";
import { Segment } from "../../../../packages/react/src/SegmentedControl/Segment.js";
import { SegmentedControl } from "../../../../packages/react/src/SegmentedControl/SegmentedControl.js";
import { Select } from "../../../../packages/react/src/Select/Select.js";
import { Skeleton } from "../../../../packages/react/src/Skeleton/Skeleton.js";
import { Stack } from "../../../../packages/react/src/Stack/Stack.js";
import { StatusTag } from "../../../../packages/react/src/StatusTag/StatusTag.js";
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
import { Tag } from "../../../../packages/react/src/Tag/Tag.js";
import { Text } from "../../../../packages/react/src/Text/Text.js";
import { Toast } from "../../../../packages/react/src/Toast/Toast.js";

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
    <Stack gap={12}>
      <Stack direction="row" gap={8}>
        <Button data-testid="button">Place bid</Button>
        <Button data-testid="button-32" size={32}>Size 32</Button>
        <IconButton data-testid="icon-button" aria-label="Search"><IconSearch /></IconButton>
        <SegmentedControl data-testid="segmented" aria-label="Type" value={type} onValueChange={setType}>
          <Segment value="ioc">IOC</Segment>
          <Segment value="gtc">GTC</Segment>
        </SegmentedControl>
      </Stack>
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
    </Stack>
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
    <Stack direction="row" align="start" gap={24} style={{ padding: 24 }}>
      <section aria-label="Default density" data-testid="default">
        <Stack gap={12}>
          <Sample />
          <SizedTable />
        </Stack>
      </section>
      <section aria-label="Compact density" data-psi-density="compact" data-testid="compact">
        <Stack gap={12}>
          <Sample />
          <SizedTable />
          <div data-psi-density="default" data-testid="nested-default">
            <Button data-testid="nested-button">Default inside compact</Button>
          </div>
        </Stack>
      </section>
    </Stack>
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
        <Stack gap={8}>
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
        </Stack>
      </AppShell>
    </div>
  );
}

function FrameDemo() {
  const [tab, setTab] = useState("deals");
  return (
    <AppShell
      stickyBanner
      banner={<Banner variant="neutral">Prices are delayed by 15 minutes.</Banner>}
      header={
        <NavBar
          fluid
          navLabel="Main"
          brand={<a href="#top">Desk</a>}
          actions={<Button variant="neutral">Account</Button>}
        >
          <a href="#dealing" aria-current="page">Dealing</a>
          <a href="#orders">Orders</a>
        </NavBar>
      }
      sidebar={
        <NavTree aria-label="Desk">
          <NavItem href="#prices" icon={<IconChartColumnBig />} current>Prices</NavItem>
          <NavItem href="#blotter" icon={<IconScrollText />}>Blotter</NavItem>
        </NavTree>
      }
    >
      <Tabs value={tab} onValueChange={setTab}>
        <TabList aria-label="Book">
          <Tab value="deals">Deals</Tab>
          <Tab value="positions">Positions</Tab>
        </TabList>
        <TabPanel value="deals"><SizedTable /></TabPanel>
        <TabPanel value="positions">Open positions.</TabPanel>
      </Tabs>
    </AppShell>
  );
}

/** D225 — an app frame under compact: the header is 48px, and 12px stand
 * between the tabs and their panel. */
export const CompactFrame: Story = {
  render: () => (
    <div data-psi-density="compact">
      <FrameDemo />
    </div>
  ),
};

/** D225 — the same frame at the default density: 64px, and 16px. */
export const DefaultFrame: Story = { render: () => <FrameDemo /> };

/** A trading-desk screen under compact: sidebar (entries and a group, with
 * icons), tabs, a panel with a form and a table. */
export const DenseScreen: Story = { render: () => <DenseScreenDemo /> };

/* ── The rest of compact mode (D196) ─────────────────────────────── */

const desks = [
  { value: "ldn", label: "London", description: "Opens at 07:00" },
  { value: "nyc", label: "New York", description: "Opens at 12:00" },
  { value: "sgp", label: "Singapore" },
  { value: "tyo", label: "Tokyo", disabled: true },
];

const volume: TypedTable = {
  columns: [
    { key: "month", kind: "time", grain: "month" },
    { key: "spot", kind: "money", currency: "EUR" },
    { key: "forward", kind: "money", currency: "EUR" },
  ],
  rows: [
    { month: "2026-01", spot: 820000, forward: 410000 },
    { month: "2026-02", spot: 910000, forward: 380000 },
    { month: "2026-03", spot: 760000, forward: 450000 },
    { month: "2026-04", spot: 980000, forward: 520000 },
    { month: "2026-05", spot: 1040000, forward: 490000 },
    { month: "2026-06", spot: 990000, forward: 560000 },
  ],
};

const noVolume: TypedTable = { columns: volume.columns, rows: [] };

/** The parts D174 left out, with no size set but on the two StatusTags, the
 * Combobox, the FieldStack and the Grid whose test ids say so. */
function RestSample() {
  const [desk, setDesk] = useState<string | null>("ldn");
  const [books, setBooks] = useState<string[]>(["ldn", "nyc"]);
  return (
    <Stack gap={12} style={{ inlineSize: 480 }}>
      <Stack direction="row" gap={8}>
        <Tag data-testid="tag">Spot</Tag>
        <Tag data-testid="tag-dismiss" onDismiss={() => {}}>EUR/USD</Tag>
        <StatusTag data-testid="status" status="success">Filled</StatusTag>
        <StatusTag data-testid="status-24" status="warning" size={24}>Size 24</StatusTag>
        <StatusTag data-testid="status-20" status="danger" size={20}>Size 20</StatusTag>
      </Stack>
      <FieldStack data-testid="field-stack">
        <Field label="Desk">
          <Combobox data-testid="combobox" options={desks} value={desk} onValueChange={setDesk} clearable />
        </Field>
        <Field label="Desk, size 32">
          <Combobox data-testid="combobox-32" size={32} options={desks} value={desk} onValueChange={setDesk} />
        </Field>
        <Field label="Books">
          <Combobox data-testid="combobox-multiple" multiple options={desks} value={books} onValueChange={setBooks} />
        </Field>
      </FieldStack>
      <FieldStack data-testid="field-stack-24" gap={24}>
        <Field label="Gap 24"><Input defaultValue="1" /></Field>
        <Field label="Gap 24, too"><Input defaultValue="2" /></Field>
      </FieldStack>
      <Grid data-testid="grid" minColumnWidth={160}>
        <Card>Spot</Card>
        <Card>Forward</Card>
      </Grid>
      <Grid data-testid="grid-16" minColumnWidth={160} gap={16}>
        <Card>Gap 16</Card>
        <Card>Gap 16</Card>
      </Grid>
      <Banner data-testid="banner" variant="warning" title="Prices are delayed" onDismiss={() => {}} action={<Button variant="ghost">Reconnect</Button>}>
        The feed is 40 seconds behind.
      </Banner>
      <InlineAlert data-testid="inline-alert" variant="danger" title="Limit reached">Ask the desk head to raise it.</InlineAlert>
      <div data-testid="toast"><Toast variant="success" onDismiss={() => {}} action={<Button variant="ghost">Undo</Button>}>Order placed.</Toast></div>
      <div data-testid="pager"><Pagination page={2} pageCount={12} onPageChange={() => {}} /></div>
      <div data-testid="cursor-pager"><CursorPagination hasPrevious hasNext onPrevious={() => {}} onNext={() => {}} /></div>
      <div data-testid="stat"><Stat data={volume} label="Spot" field="spot" compare="forward" locale="en-GB" /></div>
      <div data-testid="bar"><BarChart data={volume} label="Volume by month" x="month" series={["spot", "forward"]} locale="en-GB" /></div>
      <div data-testid="bars-across"><BarChart data={volume} label="Volume, across" x="month" series={["spot"]} orientation="horizontal" locale="en-GB" /></div>
      <div data-testid="line"><LineChart data={volume} label="Volume" x="month" series={["spot", "forward"]} locale="en-GB" /></div>
      <div data-testid="empty"><BarChart data={noVolume} label="No volume" x="month" series={["spot"]} locale="en-GB" /></div>
      <div data-testid="chart-view"><BarChart data={volume} label="As a table" x="month" series={["spot"]} defaultView="table" locale="en-GB" /></div>
      <ChartTable data={volume} label="Volume, all of it" locale="en-GB" />
    </Stack>
  );
}

/** The parts that follow since D196, in both densities. */
export const TheRest: Story = {
  render: () => (
    <div style={{ display: "flex", alignItems: "start", gap: 24, padding: 24 }}>
      <section aria-label="Default density" data-testid="default"><RestSample /></section>
      <section aria-label="Compact density" data-psi-density="compact" data-testid="compact"><RestSample /></section>
    </div>
  ),
};

const orders = [
  { id: "1", pair: "EUR/USD", side: "Buy", amount: "5,000,000", rate: "1.08442", status: "success", word: "Filled" },
  { id: "2", pair: "USD/JPY", side: "Sell", amount: "2,500,000", rate: "151.377", status: "neutral", word: "Working" },
  { id: "3", pair: "GBP/USD", side: "Buy", amount: "1,000,000", rate: "1.26915", status: "danger", word: "Rejected" },
  { id: "4", pair: "EUR/CHF", side: "Sell", amount: "3,000,000", rate: "0.95310", status: "warning", word: "Partly filled" },
] as const;

/** A dense screen with nothing sized by hand: a form, tags, a table, a
 * Combobox and charts (D196). */
export const Workbench: Story = {
  render: function WorkbenchDemo() {
    const [desk, setDesk] = useState<string | null>("ldn");
    const [books, setBooks] = useState<string[]>(["ldn", "nyc"]);
    return (
      <div data-psi-density="compact" data-testid="workbench" style={{ padding: 16, maxInlineSize: 1120 }}>
        <Stack gap={12}>
          <Banner variant="warning" onDismiss={() => {}}>Prices are 40 seconds behind.</Banner>
          <div style={{ display: "grid", gridTemplateColumns: "280px minmax(0, 1fr)", gap: 12, alignItems: "start" }}>
            <Card>
              <Text as="h2" size={14} weight="medium">New order</Text>
              <FieldStack>
                <Field label="Pair"><Select><option>EUR/USD</option><option>USD/JPY</option></Select></Field>
                <Field label="Amount"><Input defaultValue="5,000,000" /></Field>
                <Field label="Desk"><Combobox options={desks} value={desk} onValueChange={setDesk} clearable /></Field>
                <Field label="Books"><Combobox multiple options={desks} value={books} onValueChange={setBooks} /></Field>
                <Stack direction="row" gap={8}>
                  <Button variant="accent">Place order</Button>
                  <Button>Cancel</Button>
                </Stack>
              </FieldStack>
            </Card>
            <Stack gap={12}>
              <Grid minColumnWidth={200}>
                <Card><Stat data={volume} label="Spot" field="spot" locale="en-GB" /></Card>
                <Card><Stat data={volume} label="Forward" field="forward" locale="en-GB" /></Card>
                <Card><Stat data={volume} label="Spot against forward" field="spot" compare="forward" locale="en-GB" /></Card>
              </Grid>
              <Table aria-label="Orders">
                <TableHead>
                  <TableRow>
                    <TableHeaderCell>Pair</TableHeaderCell>
                    <TableHeaderCell>Side</TableHeaderCell>
                    <TableHeaderCell numeric>Amount</TableHeaderCell>
                    <TableHeaderCell numeric>Rate</TableHeaderCell>
                    <TableHeaderCell>Status</TableHeaderCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {orders.map((o) => (
                    <TableRow key={o.id}>
                      <TableCell>{o.pair}</TableCell>
                      <TableCell><Tag>{o.side}</Tag></TableCell>
                      <TableCell numeric>{o.amount}</TableCell>
                      <TableCell numeric>{o.rate}</TableCell>
                      <TableCell><StatusTag status={o.status}>{o.word}</StatusTag></TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
              <Card>
                <BarChart data={volume} label="Volume by month" x="month" series={["spot", "forward"]} height={200} locale="en-GB" />
              </Card>
            </Stack>
          </div>
        </Stack>
      </div>
    );
  },
};

/** An open Dialog under compact (D196). */
export const CompactDialog: Story = {
  render: () => (
    <div data-psi-density="compact">
      <Dialog
        open
        onClose={() => {}}
        title="Cancel the order?"
        description="It is working in the market."
        footer={<><Button>Keep it</Button><Button variant="danger">Cancel order</Button></>}
      >
        <FieldStack>
          <Field label="Reason"><Input defaultValue="Wrong amount" /></Field>
          <Field label="Desk"><Combobox options={desks} defaultValue="ldn" /></Field>
        </FieldStack>
      </Dialog>
    </div>
  ),
};

/** An open Menu under compact, with every kind of item (D196). */
export const CompactMenu: Story = {
  render: () => (
    <div data-psi-density="compact" style={{ minBlockSize: 260 }}>
      <Menu open onClose={() => {}} aria-label="View" trigger={<Button>View</Button>}>
        <MenuRadioGroup aria-label="Sort by" value="name" onValueChange={() => {}}>
          <MenuRadioItem value="name">Name</MenuRadioItem>
          <MenuRadioItem value="date">Date</MenuRadioItem>
        </MenuRadioGroup>
        <MenuSeparator />
        <MenuCheckboxItem checked onCheckedChange={() => {}}>Grid lines</MenuCheckboxItem>
        <MenuItem onSelect={() => {}}>Reset the view</MenuItem>
        <MenuText>Saved for this desk</MenuText>
      </Menu>
    </div>
  ),
};
