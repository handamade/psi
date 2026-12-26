import React from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { Calendar } from "../Calendar/Calendar.js";
import { DatePicker } from "../DatePicker/DatePicker.js";
import { DateRangePicker } from "../DatePicker/DateRangePicker.js";
import { Input } from "../Input/Input.js";
import { Link } from "../Link/Link.js";
import { Menu } from "../Menu/Menu.js";
import { MenuItem } from "../Menu/MenuItem.js";
import { MenuSubmenu } from "../Menu/MenuSubmenu.js";
import { NumberInput } from "../NumberInput/NumberInput.js";
import { Stack } from "../Stack/Stack.js";
import { Button } from "../Button/Button.js";
import { ButtonGroup } from "../ButtonGroup/ButtonGroup.js";
import { ScrollRegion } from "../ScrollRegion/ScrollRegion.js";
import { Table } from "../Table/Table.js";
import { TableBody } from "../Table/TableBody.js";
import { TableCell } from "../Table/TableCell.js";
import { TableHead } from "../Table/TableHead.js";
import { TableHeaderCell } from "../Table/TableHeaderCell.js";
import { TableRow } from "../Table/TableRow.js";
import { Grid } from "../Grid/Grid.js";
import { StatusTag } from "../StatusTag/StatusTag.js";
import { Tab } from "../Tabs/Tab.js";
import { TabList } from "../Tabs/TabList.js";
import { TabPanel } from "../Tabs/TabPanel.js";
import { Tabs } from "../Tabs/Tabs.js";
import { Tag } from "../Tag/Tag.js";
import { Text } from "../Text/Text.js";
import { Card } from "./Card.js";
import { CardAction } from "./CardAction.js";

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

/** D206: the whole card is one link or button, and the button in it still works. */
export const Pressable: Story = {
  render: () => (
    <Grid>
      <Card>
        <Text as="h3" weight="medium"><CardAction href="#sales">Sales</CardAction></Text>
        <Text tone="secondary">Orders and refunds, by month.</Text>
        <div><Button>Download</Button></div>
      </Card>
      <Card hoverLift media={<MediaPlaceholder height={80} />}>
        <Text as="h3" weight="medium"><CardAction onClick={() => {}}>Stock</CardAction></Text>
        <Text tone="secondary">What is running low.</Text>
      </Card>
      <Card>
        <Text as="h3" weight="medium"><CardAction disabled onClick={() => {}}>Staff</CardAction></Text>
        <Text tone="secondary">You have no access.</Text>
      </Card>
    </Grid>
  ),
};

function Plans() {
  const [plan, setPlan] = React.useState("team");
  return (
    <Grid role="group" aria-label="Plan">
      <Card selected={plan === "basic"}>
        <Text weight="medium"><CardAction onClick={() => setPlan("basic")}>Basic</CardAction></Text>
        <Text tone="secondary">One person, 3 projects.</Text>
      </Card>
      <Card selected={plan === "team"}>
        <Text weight="medium"><CardAction onClick={() => setPlan("team")}>Team</CardAction></Text>
        <Text tone="secondary">Ten people, any number of projects.</Text>
        <Stack direction="row" gap={8}>
          <Tag variant="accent" subtle>New</Tag>
          <StatusTag status="success">Paid</StatusTag>
          <StatusTag status="warning">Ends soon</StatusTag>
          <StatusTag status="danger">Failed</StatusTag>
        </Stack>
      </Card>
      <Card selected={plan === "photo"} media={<MediaPlaceholder height={80} />}>
        <Text weight="medium"><CardAction onClick={() => setPlan("photo")}>With a picture</CardAction></Text>
      </Card>
    </Grid>
  );
}

/** D206: what else a pressable card may hold. A status is part of the press; a
 * group, a table with a sticky header and a menu are not. */
export const PressableContents: Story = {
  render: () => (
    <div style={{ inlineSize: 360 }}>
      <Card>
        <ButtonGroup aria-label="Report"><Button variant="outline">Copy</Button><Button variant="outline">Move</Button></ButtonGroup>
        <Text as="h3" weight="medium" tabIndex={-1}><CardAction href="#report">Report</CardAction></Text>
        <div><StatusTag status="success">Ready</StatusTag></div>
        <ScrollRegion aria-label="Rows" maxBlockSize={96}>
          <Table stickyHeader aria-label="Rows">
            <TableHead><TableRow><TableHeaderCell>Name</TableHeaderCell></TableRow></TableHead>
            <TableBody>
              {["One", "Two", "Three", "Four"].map((name) => (
                <TableRow key={name}><TableCell><Button size={24}>{name}</Button></TableCell></TableRow>
              ))}
            </TableBody>
          </Table>
        </ScrollRegion>
        <Text>The rest of the card.</Text>
      </Card>
    </div>
  ),
};

const TABS = ["Overview", "Payments", "Statements", "Documents", "Settings"];

function CardOfControls() {
  const [open, setOpen] = React.useState(false);
  const [tab, setTab] = React.useState("Overview");
  const [presses, setPresses] = React.useState(0);
  const dates = { locale: "en-GB", today: "2026-12-24" };
  return (
    <div style={{ inlineSize: 340 }}>
      <Card>
        <Text as="h3" weight="medium"><CardAction data-presses={presses} onClick={() => setPresses(presses + 1)}>Account</CardAction></Text>
        <Menu open={open} onClose={() => setOpen(false)} trigger={<Button onClick={() => setOpen(!open)}>More</Button>}>
          <MenuItem href="#statement">Statement</MenuItem>
          <MenuSubmenu label="Move to"><MenuItem href="#archive">Archive</MenuItem></MenuSubmenu>
        </Menu>
        <Tabs value={tab} onValueChange={setTab}>
          <TabList aria-label="Parts">
            {TABS.map((name) => <Tab key={name} value={name} href={`#${name}`}>{name}</Tab>)}
          </TabList>
          {TABS.map((name) => <TabPanel key={name} value={name}>{name} of the account</TabPanel>)}
        </Tabs>
        <Input aria-label="Reference" prefix="REF" clearable defaultValue="1042" />
        <NumberInput aria-label="Limit" unit="EUR" defaultValue="500" />
        <DatePicker {...dates} aria-label="Due" defaultValue="2026-12-16" clearable />
        <DateRangePicker {...dates} aria-label="Period" defaultValue={{ start: "2026-12-10", end: "2026-12-22" }} />
        <Calendar {...dates} aria-label="Paid" defaultValue="2026-12-16" />
      </Card>
    </div>
  );
}

/** D206: menus and tabs that are links, and fields with parts of their own, each
 * keep their own press. An interaction spec drives it. */
export const PressableControls: Story = { tags: ["no-vr"], render: () => <CardOfControls /> };

/** D206: chosen by an edge, a tint and a check mark; its action announces it. */
export const Selected: Story = { render: () => <Plans /> };

export const SelectedCompact: Story = {
  render: () => <div data-psi-density="compact"><Plans /></div>,
};

/** D206: the check mark over a picture, and beside one. */
export const SelectedWithMedia: Story = {
  render: () => (
    <Stack>
      <Card selected media={<MediaPlaceholder height={80} />}><CardAction onClick={() => {}}>Above</CardAction></Card>
      <Card selected variant="featured" media={<MediaPlaceholder height={120} />}><CardAction onClick={() => {}}>Beside</CardAction></Card>
    </Stack>
  ),
};

/** D223: chosen without the check mark. The corner is the app's, and the edge is
 * thicker instead. */
export const SelectedWithoutMark: Story = {
  render: () => (
    <Grid minColumnWidth={200} role="group" aria-label="Pair" style={{ inlineSize: 640 }}>
      {["EUR/USD", "USD/JPY", "EUR/GBP"].map((pair, i) => (
        <Card key={pair} selected={i === 0} selectedMark={false}>
          <Stack direction="row" gap={8}>
            <Text weight="medium" style={{ flex: 1 }}><CardAction onClick={() => {}}>{pair}</CardAction></Text>
            <Button size={24} variant="ghost">Remove</Button>
          </Stack>
        </Card>
      ))}
    </Grid>
  ),
};
