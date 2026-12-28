import { useEffect } from "react";
import { describe, it, expect, vi } from "vitest";
import { fireEvent, render } from "@testing-library/react";
import axe from "axe-core";
import {
  Button, IconButton, ButtonGroup, Card, CardAction, Chip, ChipGroup, Divider, Panel, Stack, Grid, Text, PageHeading, NavBar, AspectRatio, Field, FieldStack, Dialog, Input, Select, Combobox, Checkbox, CheckboxGroup, Switch, Tag, StatusTag, Tooltip, PointTooltip, Popover, Toolbar,
  Menu, MenuItem, MenuSubmenu, MenuRadioGroup, MenuRadioItem, MenuCheckboxItem, MenuSeparator, MenuText, Textarea, RadioGroup, Radio,
  Table, TableHead, TableBody, TableRow, TableHeaderCell, TableCell, TableCaption, TableContainer, Pagination, CursorPagination,
  Toast, ToastRegion, ToastProvider, Announcement, PsiProvider, Banner, InlineAlert, ScrollRegion, LongList, Skeleton, Spinner, CopyButton, Price, RollingFigure, FileInput, NumberInput, Calendar, DatePicker, DateRangePicker, FileTrigger, Count, Meter, SkipLink, Link, NavTree, NavGroup, NavItem, Breadcrumb, BreadcrumbItem, AppShell, AppShellBanner, Split, SplitPane,
  Tabs, TabList, Tab, TabPanel, TabsBar, SegmentedControl, Segment,
  useFieldControl, useToast, IconSimCard,
} from "./index.js";

/** A control Psi did not write, joined to a Field through useFieldControl (D84). */
function CustomCombobox() {
  const field = useFieldControl();
  return <div role="combobox" tabIndex={0} aria-expanded="false" aria-label="Airline" {...field} />;
}

/** A native file input in a styled trigger, joined to a Field (D155). */
function OwnFileTrigger() {
  const field = useFieldControl({ native: true });
  return (
    <label className="psi-control">
      <input type="file" className="psi-sr-only psi-control-input" {...field} />
      Choose a file
    </label>
  );
}

const cases: Array<[string, React.ReactElement]> = [
  ["Button", <Button>Save</Button>],
  ["Compact density (D174)", <div data-psi-density="compact"><Button>Go</Button><Field label="Amount"><Input /></Field><Table aria-label="Deals" size={24}><TableBody><TableRow><TableCell>EUR/USD</TableCell></TableRow></TableBody></Table></div>],
  ["Button busy (D184)", <><Button busy>Save</Button><Button busy href="/x">Open</Button><IconButton busy aria-label="Refresh"><svg aria-hidden="true" /></IconButton></>],
  ["Button as disabled anchor", <Button href="/x" disabled>Link</Button>],
  ["IconButton", <IconButton aria-label="Close"><svg aria-hidden="true" /></IconButton>],
  ["Card", <Card variant="stacked" media={<img alt="" src="x.png" />}>Body</Card>],
  ["Panel", <Panel><h3>Usage</h3><p>Elevated surface body.</p></Panel>],
  ["Stack of Text", <Panel><Stack gap={8} align="start"><Text as="h3" size={16} weight="medium">Nothing here</Text><Text tone="secondary">Clear a filter.</Text><Button>Clear filters</Button></Stack></Panel>],
  ["Stack in a row (D193)", <Stack direction="row" gap={8}><Tag>Draft</Tag><Button size={32}>Publish</Button></Stack>],
  ["Grid of Cards (D193)", <Grid><Card edge="dashed">Planned</Card><Card>Built</Card></Grid>],
  ["Grid as a list (D193)", <Grid as="ol" aria-label="Steps"><li><Card>Book</Card></li><li><Card>Pay</Card></li></Grid>],
  ["PageHeading over Text (D118)", <Stack gap={8}><PageHeading>Sales</PageHeading><Text tone="secondary">Invoices from the last 30 days.</Text><Text as="h2" size={18} weight="medium">Overdue</Text></Stack>],
  ["NavBar", <NavBar brand={<a href="/">DK</a>} actions={<Button size={32}>CTA</Button>}><a href="/a">A</a></NavBar>],
  ["NavBar with no links", <NavBar brand={<a href="/">DK</a>} actions={<Button size={32}>CTA</Button>} />],
  ["NavBar labelled and fluid", <NavBar fluid navLabel="Primary" brand={<a href="/">DK</a>}><a href="/a">A</a></NavBar>],
  ["SkipLink with a target", <><SkipLink href="#main">Skip to content</SkipLink><main id="main" tabIndex={-1}><h1>Page</h1></main></>],
  ["NavTree open", <NavTree aria-label="Main"><NavItem><a href="#o">Overview</a></NavItem><NavGroup label="Reports" open onOpenChange={() => {}}><NavItem><a href="#s" aria-current="page">Sales</a></NavItem><NavItem><a href="#t">Traffic</a></NavItem></NavGroup></NavTree>],
  ["NavTree closed", <NavTree aria-label="Main"><NavItem><a href="#o">Overview</a></NavItem><NavGroup label="Reports" open={false} onOpenChange={() => {}}><NavItem><a href="#s">Sales</a></NavItem></NavGroup></NavTree>],
  ["NavTree with icons and counts (D124)", <NavTree aria-label="Main"><NavItem href="#c" current icon={<IconSimCard />} count={<Count value={238} />}>Cards</NavItem><NavItem href="#s" count={<Count value={4} tone="attention" label="4 stuck" />}>Stuck</NavItem><NavGroup label="Settings" icon={<IconSimCard />} open={false} onOpenChange={() => {}}><NavItem href="#p">Profile</NavItem></NavGroup></NavTree>],
  ["NavTree in a dark sub-theme", <div data-psi-theme="dark"><NavTree aria-label="Main"><NavGroup label="Reports" open onOpenChange={() => {}}><NavItem><a href="#s" aria-current="page">Sales</a></NavItem><NavItem><a href="#t">Traffic</a></NavItem></NavGroup></NavTree></div>],
  ["Link inline and current (D119)", <Text>Read the <Link href="/terms">terms</Link> or go <Link href="/" current>home</Link>.</Text>],
  ["Breadcrumb (D204)", <Breadcrumb><BreadcrumbItem href="#h">Home</BreadcrumbItem><BreadcrumbItem><a href="#c">Cards</a></BreadcrumbItem><BreadcrumbItem>Berlin</BreadcrumbItem><BreadcrumbItem current>Card 4021</BreadcrumbItem></Breadcrumb>],
  ["Tabs that are links, with counts (D204)", <Tabs value="all" onValueChange={() => {}}><TabList aria-label="Cards"><Tab value="all" href="#all" count={<Count value={238} />}>All</Tab><Tab value="blocked" count={<Count value={4} label="4 blocked" />}><a href="#blocked">Blocked</a></Tab></TabList><TabPanel value="all"><a href="#x">A card</a></TabPanel><TabPanel value="blocked" lazy>Blocked cards</TabPanel></Tabs>],
  ["AppShell open", <AppShell skipLink={<SkipLink href="#main">Skip to content</SkipLink>} header={<NavBar fluid brand={<Button size={32} aria-expanded aria-controls="sidebar">Menu</Button>} />} sidebar={<NavTree aria-label="Main"><NavItem href="#o" current>Overview</NavItem></NavTree>}><h1>Page</h1></AppShell>],
  ["AppShell closed", <AppShell skipLink={<SkipLink href="#main">Skip to content</SkipLink>} header={<NavBar fluid brand={<Button size={32} aria-expanded={false} aria-controls="sidebar">Menu</Button>} />} sidebarOpen={false} sidebar={<NavTree aria-label="Main"><NavItem href="#o">Overview</NavItem></NavTree>}><h1>Page</h1></AppShell>],
  ["AppShell with a dark sidebar", <AppShell sidebarTheme="dark" skipLink={<SkipLink href="#main">Skip to content</SkipLink>} header={<NavBar fluid brand={<Button size={32} aria-expanded aria-controls="sidebar">Menu</Button>} />} sidebar={<NavTree aria-label="Main"><NavItem href="#o" current>Overview</NavItem><NavGroup label="Reports" open onOpenChange={() => {}}><NavItem href="#s">Sales</NavItem></NavGroup></NavTree>}><h1>Page</h1></AppShell>],
  ["AppShell closed to a rail (D188)", <AppShell sidebarCollapse="rail" sidebarOpen={false} onSidebarOpenChange={() => {}} header={<NavBar fluid brand={<Button size={32} aria-expanded={false} aria-controls="sidebar">Menu</Button>} />} sidebar={<NavTree aria-label="Main"><NavItem href="#o" current icon={<IconSimCard />}>Overview</NavItem><NavGroup label="Reports" icon={<IconSimCard />} open onOpenChange={() => {}}><NavItem href="#s">Sales</NavItem></NavGroup></NavTree>}><h1>Page</h1></AppShell>],
  ["AppShell with an overlay sidebar (D188)", <AppShell sidebarNarrow="overlay" sidebarOpen onSidebarOpenChange={() => {}} header={<NavBar fluid brand={<Button size={32} aria-expanded aria-controls="sidebar">Menu</Button>} />} sidebar={<NavTree aria-label="Main"><NavItem href="#o" current>Overview</NavItem></NavTree>}><h1>Page</h1></AppShell>],
  ["Split (D171)", <Split orientation="horizontal" label="Resize orders and detail"><SplitPane label="Orders">o</SplitPane><SplitPane label="Detail" collapsible>d</SplitPane></Split>],
  ["Split collapsed (D171)", <Split orientation="vertical" label="Resize" defaultSize={0}><SplitPane label="Top" collapsible>t</SplitPane><SplitPane label="Bottom">b</SplitPane></Split>],
  ["AppShell with a frame theme and page banners (D185)", <AppShell frameTheme="dark" skipLink={<SkipLink href="#main">Skip to content</SkipLink>} header={<NavBar fluid brand={<strong>Desk</strong>} />} banner={<Banner>App</Banner>} sidebar={<NavTree aria-label="Main"><NavItem href="#o" current>Overview</NavItem></NavTree>}><AppShellBanner><Banner variant="warning">Stale</Banner></AppShellBanner><h1>Page</h1></AppShell>],
  ["AppShell with panes (D171)", <AppShell header={<NavBar fluid brand={<strong>Desk</strong>} />}><Split orientation="horizontal" label="Resize"><SplitPane label="Positions">p</SplitPane><SplitPane label="Prices">q</SplitPane></Split></AppShell>],
  ["AspectRatio", <AspectRatio ratio={16 / 10}><img alt="demo" src="x.png" /></AspectRatio>],
  ["Input", <label>Name<Input size={32} /></label>],
  ["Input error", <label>Email<Input size={32} error aria-invalid="true" /></label>],
  ["Checkbox in an invalid, labelled Field (D135)", <Field label="Notifications" error="Choose one." required><Checkbox>Email me weekly</Checkbox></Field>],
  ["Switch in an invalid, labelled Field (D135)", <Field label="Notifications" error="Choose one."><Switch>Email me weekly</Switch></Field>],
  ["Checkbox group in error", <Field group label="Notify me" error="Pick at least one."><Checkbox>Email</Checkbox><Checkbox>SMS</Checkbox></Field>],
  ["Field with its label beside its control", <Field label="Rows per page" labelPosition="start"><Select size={32}><option>50</option></Select></Field>],
  ["FieldStack with side labels", <FieldStack labelPosition="start"><Field label="Name" required><Input /></Field><Field group label="Status" error="Pick one."><RadioGroup value="a" onValueChange={() => {}}><Radio value="a">Active</Radio><Radio value="b">Blocked</Radio></RadioGroup></Field><Field><Checkbox>Notify the owner</Checkbox></Field></FieldStack>],
  ["Select", <label>Plan<Select size={32}><option>Free</option></Select></label>],
  ["Select loading (D156)", <Field label="Plan" description="Billed monthly"><Select loading defaultValue=""><option value="" disabled>Choose a plan</option></Select></Field>],
  // D130: every story state. The popup renders in jsdom's hidden [popover], so the open list is exercised through its markup only.
  ["Combobox standalone", <Combobox options={[{ value: "ams", label: "Amsterdam" }, { value: "ber", label: "Berlin", description: "Germany" }, { value: "bru", label: "Brussels", disabled: true }]} aria-label="City" placeholder="Search cities" />],
  ["Combobox single with a value, clearable", <Combobox options={[{ value: "ams", label: "Amsterdam" }, { value: "ber", label: "Berlin", description: "Germany" }, { value: "bru", label: "Brussels", disabled: true }]} aria-label="City" defaultValue="ber" clearable />],
  ["Combobox multiple with Tags", <Combobox multiple options={[{ value: "ams", label: "Amsterdam" }, { value: "ber", label: "Berlin", description: "Germany" }, { value: "bru", label: "Brussels", disabled: true }]} aria-label="Cities" defaultValue={["ams", "ber"]} clearable />],
  ["Combobox error and disabled", <><Combobox error options={[{ value: "ams", label: "Amsterdam" }, { value: "ber", label: "Berlin", description: "Germany" }, { value: "bru", label: "Brussels", disabled: true }]} aria-label="City" /><Combobox disabled multiple options={[{ value: "ams", label: "Amsterdam" }, { value: "ber", label: "Berlin", description: "Germany" }, { value: "bru", label: "Brussels", disabled: true }]} aria-label="Cities" defaultValue={["ams"]} /></>],
  ["Combobox in a Field with controlWidth", <Field label="City" description="Where it ships from." error="Pick a city" required controlWidth={240}><Combobox options={[{ value: "ams", label: "Amsterdam" }, { value: "ber", label: "Berlin", description: "Germany" }, { value: "bru", label: "Brussels", disabled: true }]} /></Field>],
  ["Combobox in a Toolbar", <Toolbar aria-label="Filters"><Combobox options={[{ value: "ams", label: "Amsterdam" }, { value: "ber", label: "Berlin", description: "Germany" }, { value: "bru", label: "Brussels", disabled: true }]} aria-label="City" /><Button size={32}>Apply</Button></Toolbar>],
  ["Combobox right to left", <div dir="rtl"><Combobox clearable options={[{ value: "ams", label: "Amsterdam" }, { value: "ber", label: "Berlin", description: "Germany" }, { value: "bru", label: "Brussels", disabled: true }]} aria-label="City" defaultValue="ber" /></div>],
  ["Combobox loading with a more line", <Combobox options={[{ value: "ams", label: "Amsterdam" }, { value: "ber", label: "Berlin", description: "Germany" }, { value: "bru", label: "Brussels", disabled: true }]} filter={false} loading moreMessage="Showing 3 of 812" aria-label="City" />],
  ["Combobox in a form with a name", <form aria-label="Ship"><Combobox options={[{ value: "ams", label: "Amsterdam" }, { value: "ber", label: "Berlin", description: "Germany" }, { value: "bru", label: "Brussels", disabled: true }]} aria-label="City" name="city" required /></form>],
  ["Field with Input", <Field label="Email" description="We never share it."><Input size={40} /></Field>],
  ["Field error", <Field label="Email" error="Invalid email." required><Input size={40} /></Field>],
  ["Field group", <Field group label="Notifications" description="Pick channels."><Checkbox>Email</Checkbox><Switch>Push</Switch></Field>],
  ["Field required in text", <Field label="Name" required requiredText="(Required)" description="As on the passport."><Input size={40} /></Field>],
  ["Field with a custom control", <Field label="Airline" error="Pick one." required><CustomCombobox /></Field>],
  ["Field with a native file input (D155)", <Field label="Passport scan" error="Add a scan." required><OwnFileTrigger /></Field>],
  ["Dialog", <Dialog open onClose={() => {}} title="Confirm" footer={<Button variant="danger">Delete</Button>}>Are you sure?</Dialog>],
  ["Dialog aria-label only", <Dialog open onClose={() => {}} aria-label="Quick action">Content</Dialog>],
  ["Dialog forced choice", <Dialog open onClose={() => {}} title="Pick one" dismissible={false} footer={<Button variant="accent">Keep</Button>}>No escape hatch.</Dialog>],
  ["Dialog with a text close button (D101)", <Dialog open onClose={() => {}} title="Device details" closeLabel="Close">Content</Dialog>],
  ["Dialog consequential confirm (D101)", <Dialog open onClose={() => {}} title="Delete this device?" dismissible={false} closeOnEscape footer={<><Button>Cancel</Button><Button variant="danger">Delete</Button></>}>This cannot be undone.</Dialog>],
  ["Dialog as drawer (D66)", <Dialog open onClose={() => {}} placement="inline-end" title="Transaction detail" footer={<Button variant="neutral">Close</Button>}>Acme Corp — $1,240.00</Dialog>],
  ["Dialog as drawer, forced choice", <Dialog open onClose={() => {}} placement="inline-start" dismissible={false} title="Pick one" footer={<Button variant="accent">Keep</Button>}>No escape hatch.</Dialog>],
  ["Checkbox", <Checkbox>Beta features</Checkbox>],
  ["Checkbox indeterminate (D103)", <Checkbox indeterminate>Select all</Checkbox>],
  ["Textarea in a Field with a counter (D104)", <Field label="Description" error="Say what happened." required><Textarea maxLength={280} /></Field>],
  ["Checkbox with a description (D199)", <Checkbox description="One a week.">Summary</Checkbox>],
  ["CheckboxGroup in Field group with an error (D199)", <Field group label="Notify me by" required error="Pick one."><CheckboxGroup><Checkbox value="a" description="To your address.">Email</Checkbox><Checkbox value="b">Push</Checkbox></CheckboxGroup></Field>],
  ["CheckboxGroup in a Field (D199)", <Field label="Notify me by" description="Pick one or more."><CheckboxGroup><Checkbox value="a">Email</Checkbox></CheckboxGroup></Field>],
  ["Chip (D206)", <Chip defaultSelected>Unread</Chip>],
  ["ChipGroup (D206)", <ChipGroup aria-label="Status" defaultValue="open"><Chip value="open" count={<Count value={3} />}>Open</Chip><Chip value="paid" aria-disabled>Paid</Chip></ChipGroup>],
  ["ChipGroup in a Field (D206)", <Field label="Status" description="Pick any."><ChipGroup multiple defaultValue={["open"]}><Chip value="open">Open</Chip></ChipGroup></Field>],
  ["Divider (D206)", <Stack><Text>One</Text><Divider /><Text>Two</Text><Divider decorative /><Text>Three</Text></Stack>],
  ["ButtonGroup (D206)", <ButtonGroup aria-label="Invoice"><Button iconEnd={<IconSimCard />}>Send</Button><IconButton aria-label="More"><IconSimCard aria-hidden="true" /></IconButton></ButtonGroup>],
  ["Card pressed as a whole (D206)", <Card selected><Text as="h2"><CardAction onClick={() => {}}>Pro</CardAction></Text><Button>Compare</Button></Card>],
  ["Card that is a link (D206)", <Card selected><Text as="h2"><CardAction href="#pro">Pro</CardAction></Text></Card>],
  ["Input with a prefix, clear and show password (D199)", <Field label="Password" description="12 characters."><Input type="password" prefix="#" clearable revealable defaultValue="a" /></Field>],
  ["RadioGroup standalone (D104)", <RadioGroup aria-label="Density" defaultValue="a"><Radio value="a">Compact</Radio><Radio value="b">Comfortable</Radio></RadioGroup>],
  ["RadioGroup in Field group with an error (D104)", <Field group label="Category" required error="Pick one."><RadioGroup><Radio value="a">Bug</Radio><Radio value="b">Idea</Radio></RadioGroup></Field>],
  ["Switch", <Switch>Email notifications</Switch>],
  ["Tag", <Tag variant="accent" subtle>Pro</Tag>],
  ["Tag dismissible", <Tag variant="neutral" onDismiss={() => {}}>Filter</Tag>],
  ["Tag struck", <Tag variant="success" struck>Paid</Tag>],
  ["StatusTag, every status, look and size", <div>{(["neutral", "success", "warning", "danger"] as const).flatMap((status) =>
    [true, false].flatMap((subtle) => ([20, 24] as const).flatMap((size) => [true, false].map((glyph) =>
      <StatusTag key={`${status}${subtle}${size}${glyph}`} status={status} subtle={subtle} size={size} glyph={glyph}>{status}</StatusTag>))))}</div>],
  ["StatusTag struck, with a status word", <StatusTag status="danger" struck statusLabel="Failed:">3 of 12</StatusTag>],
  ["Tag struck dismissible", <Tag variant="neutral" subtle struck onDismiss={() => {}}>Berlin</Tag>],
  ["Text struck", <Text struck>The review is on Monday.</Text>],
  ["Tooltip", <Tooltip content="Info"><button>Trigger</button></Tooltip>],
  ["PointTooltip open, with an announcement (D165)", <div style={{ position: "relative" }}><PointTooltip open x={40} y={40} announce="12 Mar, spending €84"><strong>12 Mar</strong><span>Spending €84</span></PointTooltip></div>],
  ["Popover open (D198)", <Popover open aria-labelledby="pop-title" trigger={<Button size={32}>Filters</Button>}><Text as="h2" size={16} id="pop-title">Filters</Text><Field label="Name"><Input /></Field></Popover>],
  ["Popover closed (D198)", <Popover aria-label="Filters" trigger={<Button size={32}>Filters</Button>}><Field label="Name"><Input /></Field></Popover>],
  ["Toolbar labeled", <Toolbar aria-label="Filters"><label>Search<Input size={32} /></label><Tag variant="neutral">Active</Tag></Toolbar>],
  ["Toolbar unlabeled", <Toolbar><Button size={32} variant="ghost">Clear</Button></Toolbar>],
  ["Toolbar as a filter form (D87)", <Toolbar as="form" align="end" gap={12} aria-label="Filters"><Field label="Device ID"><Input size={32} /></Field><Field label="Status"><Select size={32}><option>Any</option></Select></Field><Button type="submit" variant="accent" size={32}>Find</Button></Toolbar>],
  ["Toolbar as a filter form with a field in error (D92)", <Toolbar as="form" align="start" gap={12} aria-label="Filters"><Field label="Device ID"><Input size={32} /></Field><Field label="Status" error="Pick a status."><Select size={32}><option>Any</option></Select></Field><Button type="submit" variant="accent" size={32}>Find</Button></Toolbar>],
  ["Menu open", <Menu open onClose={() => {}} trigger={<Button size={32}>Actions</Button>} aria-label="Row actions"><MenuItem onSelect={() => {}}>Rename</MenuItem><MenuSeparator /><MenuItem onSelect={() => {}} variant="danger">Delete</MenuItem></Menu>],
  ["Menu with a text line (D99)", <Menu open onClose={() => {}} trigger={<Button size={32}>Account</Button>} aria-label="Account"><MenuItem onSelect={() => {}}>Profile</MenuItem><MenuSeparator /><MenuItem onSelect={() => {}}>Sign out</MenuItem><MenuSeparator /><MenuText>Build 1.4.2</MenuText></Menu>],
  ["Menu with a text line as its description (D99)", <Menu open onClose={() => {}} trigger={<Button size={32}>Account</Button>} aria-label="Account" aria-describedby="build"><MenuItem onSelect={() => {}}>Profile</MenuItem><MenuText id="build">Build 1.4.2</MenuText></Menu>],
  ["Menu with values to pick from (D193)", <Menu open onClose={() => {}} trigger={<Button size={32}>View</Button>}><MenuRadioGroup aria-label="Colour mode" value="light" onValueChange={() => {}}><MenuRadioItem value="light">Light</MenuRadioItem><MenuRadioItem value="dark">Dark</MenuRadioItem></MenuRadioGroup><MenuSeparator /><MenuCheckboxItem checked onCheckedChange={() => {}}>Grid lines</MenuCheckboxItem><MenuItem onSelect={() => {}}>Reset</MenuItem></Menu>],
  ["Menu with links and an open submenu (D204)", <Menu open onClose={() => {}} trigger={<Button size={32}>Actions</Button>}><MenuItem href="#open">Open</MenuItem><MenuItem><a href="#log">Log</a></MenuItem><MenuItem href="#x" disabled>Archive</MenuItem><MenuSubmenu label="Move to"><MenuItem onSelect={() => {}}>Inbox</MenuItem><MenuCheckboxItem checked onCheckedChange={() => {}}>Notify</MenuCheckboxItem></MenuSubmenu></Menu>],
  ["Menu with a disabled item", <Menu open onClose={() => {}} trigger={<Button size={32}>Actions</Button>} aria-label="Actions"><MenuItem onSelect={() => {}}>Rename</MenuItem><MenuItem onSelect={() => {}} disabled>Archive</MenuItem></Menu>],
  ["Table plain", (
    <Table>
      <TableHead><TableRow><TableHeaderCell>Date</TableHeaderCell><TableHeaderCell numeric>Amount</TableHeaderCell></TableRow></TableHead>
      <TableBody><TableRow rowId="t1"><TableCell>2026-08-05</TableCell><TableCell numeric>1,240.00</TableCell></TableRow></TableBody>
    </Table>
  )],
  ["Table sortable + selectable", (
    <Table sortable selectable sort={{ key: "date", direction: "asc" }} onSortChange={() => {}} selected={new Set(["t1"])} onSelectionChange={() => {}}>
      <TableHead><TableRow><TableHeaderCell sortKey="date">Date</TableHeaderCell><TableHeaderCell sortKey="amount" numeric>Amount</TableHeaderCell></TableRow></TableHead>
      <TableBody>
        <TableRow rowId="t1" selectLabel="Select 2026-08-05 Acme"><TableCell>2026-08-05</TableCell><TableCell numeric>1,240.00</TableCell></TableRow>
        <TableRow rowId="t2" selectLabel="Select 2026-08-06 Globex"><TableCell>2026-08-06</TableCell><TableCell numeric>98.50</TableCell></TableRow>
      </TableBody>
    </Table>
  )],
  ["Table with caption, row headers and a spanning cell", (
    <Table aria-busy="false">
      <TableCaption detail="Rows 51–100 of more than 100,000" tabIndex={-1}>Applications</TableCaption>
      <TableHead><TableRow><TableHeaderCell>Id</TableHeaderCell><TableHeaderCell>Status</TableHeaderCell></TableRow></TableHead>
      <TableBody>
        <TableRow><TableCell rowHeader>APP-1042</TableCell><TableCell>Pending</TableCell></TableRow>
        <TableRow><TableCell colSpan={2}>No more applications match.</TableCell></TableRow>
      </TableBody>
    </Table>
  )],
  ["TableContainer named by its caption (D126)", (
    <TableContainer maxBlockSize={240}>
      <Table stickyHeader>
        <TableCaption>Payments</TableCaption>
        <TableHead><TableRow><TableHeaderCell>Date</TableHeaderCell><TableHeaderCell numeric>Amount</TableHeaderCell></TableRow></TableHead>
        <TableBody><TableRow rowId="t1"><TableCell>2026-08-05</TableCell><TableCell numeric>1,240.00</TableCell></TableRow></TableBody>
      </Table>
    </TableContainer>
  )],
  ["CursorPagination", <CursorPagination hasPrevious hasNext onPrevious={() => {}} onNext={() => {}} />],
  ["CursorPagination at the first page", <CursorPagination hasPrevious={false} hasNext onPrevious={() => {}} onNext={() => {}} />],
  ["Pagination", <Pagination page={4} pageCount={13} onPageChange={() => {}} />],
  ["Pagination single page", <Pagination page={1} pageCount={1} onPageChange={() => {}} />],
  ["Toast in a region", <ToastRegion><Toast variant="success">Transaction voided</Toast></ToastRegion>],
  ["Toast in a region, region role (D90)", <ToastRegion><Toast variant="success">Transaction voided</Toast></ToastRegion>],
  ["Toast danger routes assertive", <ToastRegion><Toast variant="danger">Could not void the transaction</Toast></ToastRegion>],
  ["Toast with action and dismiss", <ToastRegion><Toast variant="success" action={<Button variant="ghost" size={32}>Undo</Button>} onDismiss={() => {}}>Transaction voided</Toast></ToastRegion>],
  ["Toast region empty", <ToastRegion>{null}</ToastRegion>],
  ["Toast success routed assertive", <ToastRegion><Toast variant="success" politeness="assertive">Application accepted</Toast></ToastRegion>],
  ["Toast with a translated status word", <ToastRegion><Toast variant="danger" statusLabel="Fehler:">Nicht gespeichert</Toast></ToastRegion>],
  ["Table selectable with translated labels and a row header (D128)", (
    <Table selectable selected={new Set(["t1"])} onSelectionChange={() => {}} selectAllLabel="Alle Zeilen auswählen" selectRowLabel="Zeile auswählen">
      <TableHead><TableRow><TableHeaderCell>Empfänger</TableHeaderCell><TableHeaderCell numeric>Betrag</TableHeaderCell></TableRow></TableHead>
      <TableBody>
        <TableRow rowId="t1"><TableCell rowHeader>Acme</TableCell><TableCell numeric>1.240,00</TableCell></TableRow>
        <TableRow rowId="t2"><TableCell>Globex</TableCell><TableCell numeric>98,50</TableCell></TableRow>
      </TableBody>
    </Table>
  )],
  ["Toast with a translated dismiss label (D117)", <ToastRegion><Toast onDismiss={() => {}} dismissLabel="Benachrichtigung schließen">Gespeichert</Toast></ToastRegion>],
  ["Announcements beside a toast", <ToastRegion data-react-aria-top-layer=""><Toast variant="success">Saved</Toast><Announcement>Row 12 updated</Announcement><Announcement politeness="assertive">2 fields need attention</Announcement></ToastRegion>],
  ["Banner neutral", <Banner>Scheduled maintenance on Saturday.</Banner>],
  ["Banner danger with action and dismiss", <Banner variant="danger" title="Payment failed" action={<Button variant="ghost" size={32}>Retry</Button>} onDismiss={() => {}}>Your card was declined.</Banner>],
  ["InlineAlert neutral", <InlineAlert>Changes are saved automatically.</InlineAlert>],
  ["InlineAlert with a list in a ScrollRegion (D176)", <InlineAlert variant="danger" title="2 rows were not added"><ScrollRegion aria-label="Rows not added"><ul><li>Row 3</li><li>Row 9</li></ul></ScrollRegion></InlineAlert>],
  ["InlineAlert with a LongList (D176)", <InlineAlert variant="danger" title="3 rows were not added"><LongList aria-label="Rows not added"><li>Row 3</li><li>Row 9</li><li>Row 12</li></LongList></InlineAlert>],
  ["PsiProvider (D180)", <PsiProvider><Select aria-label="Country" loading /></PsiProvider>],
  ["ScrollRegion as a group (D176)", <ScrollRegion role="group" aria-label="Log">Copied.</ScrollRegion>],
  ["InlineAlert danger with action", <InlineAlert variant="danger" title="Payment failed" action={<Button variant="ghost" size={32}>Retry</Button>}>Your card was declined.</InlineAlert>],
  ["Spinner (D184)", <><Spinner>Reading the card…</Spinner><Spinner /><StatusTag status="neutral" glyph={false}><Spinner size={12}>Reading</Spinner></StatusTag></>],
  ["Skeleton text", <div aria-busy="true"><Skeleton lines={3} /></div>],
  ["Skeleton block", <div aria-busy="true"><Skeleton variant="block" size={48} /></div>],
  ["CopyButton", <CopyButton value="ORD-1042" />],
  ["FileInput in a Field (D158)", <Field label="Card file" required error="Add a file."><FileInput /></Field>],
  ["FileInput on its own (D158)", <FileInput aria-label="Card file" file={{ name: "cards.csv" }} />],
  ["NumberInput in a Field (D178)", <Field label="Threshold" required error="Enter 100 or less."><NumberInput unit="%" max={100} defaultValue="120" name="threshold" /></Field>],
  ["NumberInput with a step (D178)", <NumberInput aria-label="Weight" step={0.5} min={0} unit="kg" unitLabel="kilograms" defaultValue="12.5" />],
  ["Calendar with a mark and weekends off (D203)", <Calendar aria-label="Trade date" today="2026-12-24" defaultValue="2026-12-23" marks={[{ date: "2026-12-28", label: "Settlement date" }]} isDateUnavailable={(_, weekday) => weekday === 0 || weekday === 6} />],
  ["DatePicker in a Field (D203)", <Field label="Trade date" required error="Enter a date."><DatePicker clearable name="trade" defaultValue="2026-12-24" /></Field>],
  ["DateRangePicker in a Field (D203)", <Field label="Period" error="Enter both dates."><DateRangePicker clearable defaultValue={{ start: "2026-12-01", end: "2026-12-24" }} /></Field>],
  ["DateRangePicker in a group Field (D203)", <Field group label="Period"><DateRangePicker /></Field>],
  ["FileTrigger (D158)", <FileTrigger onFileSelect={() => {}}>Restore a backup</FileTrigger>],
  ["Price (D223)", <Text><Price value="1.08512" decimals={5} move="up" /> <Price value="154.32" decimals={2} stale /> <Price value={null} decimals={5} /></Text>],
  ["RollingFigure (D233)", <Text>Total <RollingFigure value={123450} format={{ kind: "money", currency: "EUR" }} /></Text>],
  ["Buy and sell buttons with a caption (D223)", <><Button variant="sell" caption="Sell EUR"><Price value="1.08512" decimals={5} /></Button><Button variant="buy" caption="Buy EUR" busy><Price value="1.08523" decimals={5} /></Button><Button caption="From" href="/x">Berlin</Button></>],
  ["Card chosen without its mark (D223)", <Card selected selectedMark={false}><CardAction onClick={() => {}}>EUR/USD</CardAction></Card>],
  ["Count neutral and attention (D124)", <Text>Cards <Count value={238} /> stuck <Count value={4} tone="attention" label="4 stuck" /></Text>],
  ["Meter limit at each level (D165)", <div><Meter label="Groceries" value={340} max={500} valueText="€340 of €500" /><Meter label="Transport" value={460} max={500} /><Meter label="Dining" value={540} max={500} valueText="€540 of €500, €40 over" /></div>],
  ["Meter goal, filling and reached (D165)", <div><Meter kind="goal" label="Holiday fund" value={1200} max={2000} /><Meter kind="goal" label="Laptop" value={2000} max={2000} /></div>],
  ["SegmentedControl on its own (D132)", <SegmentedControl aria-label="Color scheme" value="light" onValueChange={() => {}}><Segment value="light">Light</Segment><Segment value="dark">Dark</Segment><Segment value="system">System</Segment></SegmentedControl>],
  ["SegmentedControl with a disabled segment, size 24, fill (D132)", <SegmentedControl aria-label="Theme" value="light" onValueChange={() => {}} size={24} fill><Segment value="light">light</Segment><Segment value="dark">dark</Segment><Segment value="acme" disabled>acme</Segment><Segment value="ember">ember</Segment></SegmentedControl>],
  ["SegmentedControl inside Tabs (D132)", <Tabs value="map" onValueChange={() => {}}><SegmentedControl aria-label="Diagram"><Segment value="map">Map</Segment><Segment value="trace">Trace</Segment></SegmentedControl><TabPanel value="map">The map</TabPanel><TabPanel value="trace">The trace</TabPanel></Tabs>],
  ["Tabs with a TabsBar (D165)", <Tabs value="chart" onValueChange={() => {}}><TabsBar><h3>Spending</h3><SegmentedControl aria-label="Spending: view"><Segment value="chart">Chart</Segment><Segment value="table">Table</Segment></SegmentedControl></TabsBar><TabPanel value="chart">The chart</TabPanel><TabPanel value="table">The table</TabPanel></Tabs>],
  ["Tabs with a TabList in a TabsBar (D165)", <Tabs value="all" onValueChange={() => {}}><TabsBar><h3>Spending</h3><TabList aria-label="Views"><Tab value="all">All</Tab><Tab value="flagged">Flagged</Tab></TabList></TabsBar><TabPanel value="all">All rows</TabPanel><TabPanel value="flagged">Flagged rows</TabPanel></Tabs>],
  ["Tabs horizontal", <Tabs value="all" onValueChange={() => {}}><TabList aria-label="Views"><Tab value="all">All</Tab><Tab value="flagged">Flagged</Tab></TabList><TabPanel value="all">All rows</TabPanel><TabPanel value="flagged">Flagged rows</TabPanel></Tabs>],
  ["Tabs vertical", <Tabs value="all" onValueChange={() => {}} orientation="vertical"><TabList aria-label="Views"><Tab value="all">All</Tab><Tab value="flagged">Flagged</Tab></TabList><TabPanel value="all">All rows</TabPanel><TabPanel value="flagged">Flagged rows</TabPanel></Tabs>],
  ["Tabs with a disabled tab", <Tabs value="all" onValueChange={() => {}}><TabList aria-label="Views"><Tab value="all">All</Tab><Tab value="archived" disabled>Archived</Tab></TabList><TabPanel value="all">All rows</TabPanel><TabPanel value="archived">Archived rows</TabPanel></Tabs>],
];

async function violationsOf(el: React.ReactElement): Promise<string[]> {
  const { container } = render(el);
  const results = await axe.run(container, {
    rules: { "color-contrast": { enabled: false } }, // jsdom cannot compute; gated at token build instead
  });
  return results.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.html).join(", ")}`);
}

describe("axe: no violations in rendered components", () => {
  for (const [name, el] of cases) {
    it(name, async () => {
      expect(await violationsOf(el)).toEqual([]);
    });
  }

  // D130: the open list: the listbox, its options, the status lines and the
  // live region. axe skips hidden content; vitest.setup.ts shows an open popup.
  for (const [name, multiple, extra] of [
    ["Combobox open, single, a highlighted option", false, {}],
    ["Combobox open, multiple with picks", true, {}],
    ["Combobox open, loading with a more line", false, { loading: true, filter: false as const, moreMessage: "Showing 3 of 812" }],
  ] as const) {
    it(name, async () => {
      const options = [{ value: "ams", label: "Amsterdam" }, { value: "ber", label: "Berlin", description: "Germany" }, { value: "bru", label: "Brussels", disabled: true }];
      const { container } = render(
        multiple
          ? <Combobox multiple options={options} aria-label="Cities" defaultValue={["ber"]} {...extra} />
          : <Combobox options={options} aria-label="City" defaultValue="ber" {...extra} />,
      );
      fireEvent.keyDown(container.querySelector("input")!, { key: "ArrowDown" });
      expect(container.querySelector("[aria-activedescendant]")).not.toBeNull();
      // Proof that axe reads the list rather than skipping it as hidden.
      expect(getComputedStyle(container.querySelector("[data-psi-combobox-popup]")!).display).toBe("block");
      const results = await axe.run(container, { rules: { "color-contrast": { enabled: false } } });
      expect(results.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.html).join(", ")}`)).toEqual([]);
    });
  }

  // Apart from the table because it warns by design (D93): the spy keeps the
  // run's output clean and proves the warning is the only thing it does.
  it("Tabs whose value matches no tab", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    try {
      const el = (
        <Tabs value="gone" onValueChange={() => {}}>
          <TabList aria-label="Views"><Tab value="all">All</Tab><Tab value="flagged">Flagged</Tab></TabList>
          <TabPanel value="all">All rows</TabPanel><TabPanel value="flagged">Flagged rows</TabPanel>
        </Tabs>
      );
      expect(await violationsOf(el)).toEqual([]);
    } finally {
      warn.mockRestore();
    }
  });
});

describe("a filter form's error line describes its control (D92)", () => {
  it("the Status select is described by the error text, in an align=start filter form", () => {
    const { getByRole, getByText } = render(
      <Toolbar as="form" align="start" gap={12} aria-label="Filters">
        <Field label="Device ID"><Input size={32} /></Field>
        <Field label="Status" error="Pick a status."><Select size={32}><option>Any</option></Select></Field>
        <Button type="submit" variant="accent" size={32}>Find</Button>
      </Toolbar>,
    );
    const status = getByRole("combobox", { name: "Status" });
    const describedBy = status.getAttribute("aria-describedby");
    expect(describedBy).toBeTruthy();
    expect(describedBy).toBe(getByText("Pick a status.").id);
    expect(status).toHaveAccessibleDescription("Pick a status.");
    expect(status).toHaveAttribute("aria-invalid", "true");
  });
});

describe("axe: the announcement region is a landmark (D90)", () => {
  // axe 4.12 reports a name on a role-less div as `incomplete` ("needs
  // review"), not as a violation, so asserting on `violations` alone could
  // never go red for this defect. Real-browser measurement is in the D90 spec.
  it("raises neither a violation nor a needs-review result for aria-prohibited-attr", async () => {
    const { container } = render(<ToastRegion><Toast variant="success">Transaction voided</Toast></ToastRegion>);
    // axe skips what is hidden, and would then find nothing whatever the markup is.
    expect(container.firstElementChild).toBeVisible();
    const results = await axe.run(container, {
      rules: { "color-contrast": { enabled: false } },
    });
    const prohibited = [...results.violations, ...results.incomplete].filter((r) => r.id === "aria-prohibited-attr");
    expect(prohibited.map((r) => r.nodes.map((n) => n.html))).toEqual([]);
  });
});

describe("axe: a provider that has announced (D91)", () => {
  function AnnounceOnce() {
    const toast = useToast();
    useEffect(() => void toast.announce("Row 12 updated"), [toast]);
    return <p>Rows</p>;
  }

  it("raises no violations with the announcement in its wrapper", async () => {
    const { container } = render(
      <ToastProvider aria-label="Notifications" data-react-aria-top-layer="">
        <AnnounceOnce />
      </ToastProvider>,
    );
    const region = container.querySelector<HTMLElement>("[data-psi-toast-region]")!;
    expect(region.querySelector("[data-psi-announcement]")).toHaveTextContent("Row 12 updated");
    // As in D90: jsdom leaves the shown region `display: none`; show it so axe looks.
    region.style.display = "block";
    const results = await axe.run(container, {
      rules: { "color-contrast": { enabled: false } },
    });
    expect(results.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.html).join(", ")}`)).toEqual([]);
  });
});
