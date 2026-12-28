import { easings, motionPresets, pressGive, springs } from "./scales/motion.js";
import { springToLinear } from "./scales/spring.js";

const spring = springToLinear(springs.spring);
export const guidance = {
  variants: [
    { variant: "accent", intent: "Primary action, draws attention", typicalUse: "Submit, CTA, main action in a group" },
    { variant: "accent-subtle", intent: "Accent tone, lower visual weight", typicalUse: "Selected state, active filter, soft CTA" },
    { variant: "neutral", intent: "Default, structurally present", typicalUse: "Secondary actions, toolbar buttons" },
    { variant: "neutral-subtle", intent: "Minimal chrome", typicalUse: "Inline actions, table row actions" },
    { variant: "ghost", intent: "No visible container until hover", typicalUse: "Icon-only triggers, compact toolbars" },
    { variant: "outline", intent: "Bordered ghost — visible structure, no fill until hover", typicalUse: "Marketing CTA, download button; hover fills accent" },
    { variant: "danger", intent: "Destructive action", typicalUse: "Delete, remove, disconnect" },
    { variant: "danger-subtle", intent: "Destructive context, low urgency", typicalUse: "A destructive action among others of equal weight" },
    { variant: "buy", intent: "The buy side of a market, tinted blue (Button only)", typicalUse: "A price to buy at. Its text says Buy" },
    { variant: "sell", intent: "The sell side of a market, tinted red (Button only)", typicalUse: "A price to sell at. Its text says Sell" },
  ],
  // D173 — the same words mean something else on a component that shows a
  // status: danger there is a result, not a warning about an action.
  statusVariants: [
    { variant: "neutral", intent: "No particular state", typicalUse: "Not checked yet, a plain category" },
    { variant: "accent", intent: "Highlighted, not a status (Tag only)", typicalUse: "A plan, a new item" },
    { variant: "success", intent: "Passed or complete", typicalUse: "Passed, paid, healthy" },
    { variant: "warning", intent: "Needs attention, nothing has failed", typicalUse: "Under watch, expiring, incomplete" },
    { variant: "danger", intent: "Failed, contradictory or blocking", typicalUse: "Refused, expired, mismatched" },
  ],
  rules: [
    "One accent per visual group; everything else neutral or ghost.",
    "danger on an action (Button, IconButton, FileTrigger, CopyButton, MenuItem) is only for a destructive one, or one with real consequences. On a component that shows a status (StatusTag, Tag, Banner, InlineAlert, Toast) it means failed, contradictory or blocking, and needs no action to be destructive.",
    "A status, such as a check result, a review state or a health, is StatusTag: <StatusTag status=\"success|warning|danger|neutral\">Passed</StatusTag>. It adds a shape, so the status never rests on colour, and its label passes AA on every table row; 20px by itself in compact density, or size={20} for one dense table, subtle={false} for one prominent status. A category, a plan or a removable filter is Tag. The shape alone, for a legend or a lamp, is StatusGlyph with the word beside it.",
    "Sizes are px numbers (24|32|40|48), never S/M/L.",
    "Typography tokens are --psi-text-{size}-{lineHeight}-{weight}.",
    "Override component tokens (--psi-{component}-*), not semantic tokens, for one-off theming.",
    "--psi-button-font overrides button typography across all sizes (ember → mono).",
    "Wrap labeled form controls in Field — label association, description/error line, aria-describedby and aria-invalid come wired; don't hand-roll label+message rows.",
    "Field is for a control with a *visible* label. A toolbar filter control named by aria-label or placeholder takes neither a Field nor a hand-rolled label row — compare filter-toolbar (no labels) with table-pagination (\"Rows per page\" visible, so Field). Filters with visible labels submitted together by a Find button are filter-form: a Toolbar as=\"form\" align=\"start\" of Fields with one-line labels, where a field's error line is the Field's own and hangs below its control.",
    "Label beside its control: <Field labelPosition=\"start\"> for one field in a toolbar or pager (keep Toolbar align=\"center\"); <FieldStack labelPosition=\"start\"> for a form whose labels share one column, as wide as the longest label up to --psi-field-label-max-width, stacking below 480px of the form's width. A theme sets --psi-field-label-align: end to put labels against their controls.",
    "Width of a control: <Field controlWidth={80|120|160|240|320|480|\"toolbar\"}> sizes the control it wraps in px and lets it shrink in a narrower column; the label and message keep the Field's width. Pick the step from the value: at size 32 an Input fits about 7/12/17/26/36/55 digits (an ICCID's 20 digits → 240; a page-size Select → 80). Without it the control fills the Field. A FieldStack stops at --psi-field-stack-max-width (640px). In a Toolbar, the control of a top-labelled Field without controlWidth takes --psi-toolbar-control-width (200px), as a bare control does, so a filter-form row is even; controlWidth replaces it. controlWidth=\"toolbar\" gives a control outside a Toolbar that same width.",
    "A popup's maximum height is --psi-popup-max-height (320px), shared by every popup through its own alias (--psi-menu-max-height, --psi-combobox-popup-max-height); past it the popup scrolls. Popover, which holds more than a list, has its own 480px (--psi-popover-max-height). Override the alias for one component, the shared token for all.",
    // D231
    "Psi's own Menu, Popover, DatePicker, Combobox and Tooltip grow from the corner where they meet their control and close quicker than they opened: write no opening animation for them. --psi-popup-open-scale (0.9) is the size they open from, --psi-tooltip-open-scale (0.96) the same for a hint; 1 leaves the fade only. Focus, keys and presses never wait for it. Close one with its open prop, not by unmounting it, or it goes with no movement.",
    "Select for a short fixed list; Combobox when the list is long enough to search, or more than one value is picked. Combobox takes options as data ({value, label, description?, disabled?, group?}; group draws a heading), filters as the user types, and with multiple shows the picked values as Tags. Select has no multiple. While a Select's options load, pass loading, never disabled: it keeps focus and the value.",
    "A list in a message that can be long is a LongList: <LongList aria-label=\"Rows not added\"> around the <li>s. It shows the first item and \"Show 17 more\", and keeps its own state. Put the count in the message's title.",
    "A log or other long content inside a Panel, a Dialog or a message goes in a ScrollRegion: <ScrollRegion aria-label=\"Import log\">. It is a named tab stop that scrolls past --psi-scroll-region-max-height (320px) or its maxBlockSize. Keep the count outside it. A Table uses TableContainer. Never build a scrolling box by hand.",
    "NumberInput for a quantity, an amount, a rate or a percentage: <NumberInput unit=\"%\" fractionDigits={2} min={0} max={100} value={v} onValueChange={setV} onProblemChange={setProblem}>. value is a decimal string or null, never a number, so no decimal place is lost; it reads and writes the locale's notation, groups digits once left, and never rounds, clamps or guesses. Put your words for onProblemChange in the Field's error. step makes it a spinbutton stepped by the arrow keys; grouping={false} for a rate or a price; prefix=\"$\" for a sign before the number. A code, an identifier, a card or phone number is Input. Do not use Input type=\"number\" for a value that is stored: it drops trailing zeros and reports text it cannot read as empty.",
    "A date: <DatePicker value={date} onValueChange={setDate}> in a Field, which can be typed into and opens a calendar; DateRangePicker for a first and a last day; Calendar for a month always on the page. A value is a plain YYYY-MM-DD string or null, never a Date. time=\"minute\" or \"second\" adds a time, and the value is then YYYY-MM-DDTHH:mm with no zone; presets adds quick choices such as Today and Last 7 days, never buttons of your own. isDateUnavailable switches days off and may return the reason, marks shows a day the app worked out, such as a settlement date, and onProblemChange says what to put in the Field's error. Input type=\"date\" is enough when any day will do, in the browser's language, with nothing marked. Never build a calendar by hand.",
    "FileInput in a Field when the file is one of a form's values; FileTrigger, a Button that opens the picker, when the app acts on the file at once. Both take one file. accept only filters the picker: check the file in the handler and on the server.",
    "Pick between Tooltip, Menu, Popover and Dialog by what is inside and whether the page waits. Words with nothing to press, on hover and focus: Tooltip. A list of actions, or one value picked from a list that closes at once: Menu; an item that only goes to a page is a link, <MenuItem href>. Anything else beside its trigger while the page stays usable, such as a filter form, a colour choice or an explanation with a link: <Popover trigger={<Button>Filters</Button>} aria-label=\"Filters\" width={320}>. A task the page must wait for, a confirmation, or more than about six fields: Dialog. Never put a form in a Menu or a link in a Tooltip. See the guide overlays.",
    "Use Dialog for blocking modal flows — title/footer slots, dismissible gate; danger stays on the footer Buttons, one accent per group. Its body scrolls between them, so actions belong in footer.",
    "Text links are Link (React) or the .psi-link class on any <a>: accent colour, underlined at rest, never by colour alone. A router app passes its own link as Link's only child. Button href is for an action that should look like a button. Inside a NavItem or among NavBar's links, pass your router link itself, not Link.",
    "Pick between Tabs, SegmentedControl and RadioGroup by the job. Switch 2–4 views of one region compactly (Map/Trace, Preview/Code): <Tabs> with a <SegmentedControl aria-label> (no value: Tabs owns it) of <Segment>s in place of TabList, outside the TabPanels, plus a TabPanel per segment. Switch page sections, more than 4 views, or a vertical list: Tabs + TabList + Tab. Pick one of 2–4 short options that applies at once (Light/Dark/System, a theme): <SegmentedControl aria-label value onValueChange>, a radio group wherever it sits (value makes it one). A value a form submits, options with descriptions, or more than 4: RadioGroup (Select for many). An action: Button or Toolbar. Segment labels are one or two words; the control never wraps, and truncates them when its container is narrower, or with overflow=\"select\" (a radio group only) becomes a Select of the same options until they fit again; fill shares the width equally. Sizes 24|32|40.",
    "A count after a label is Count: neutral by default; tone=\"attention\" is a pill and should carry a label (\"4 stuck\"), since the tone is visual. A Count is never a live region. Pass it as the count of a NavItem, NavGroup, Tab, Chip or TableCaption, and an icon as icon on NavItem or NavGroup; the icon is decorative and sized by the tree.",
    "The path to a page that sits under others is Breadcrumb: every level as a BreadcrumbItem, the last with current. It shortens itself to its room; never cut the levels or draw the separators yourself.",
    "A value against a limit or a goal is Meter: <Meter label value max valueText>. kind=\"limit\" (default) is neutral below warnAt (0.9), warning from warnAt to max inclusive, danger past max; kind=\"goal\" fills in the accent and turns success at max. Meter does not format: pass valueText (useFormat writes the amounts), and say the limit in it (\"€540 of €500\") so the level never rests on colour. It is not progress through a task.",
    "A tooltip at a data point or a crosshair is PointTooltip, not Tooltip: <PointTooltip open x y announce onDismiss> inside the positioned plot. The bubble is aria-hidden; announce speaks through its own polite live region. Keep it mounted and switch open; set announce on keyboard moves, not pointer moves, and pass onDismiss so Escape closes it.",
    "Quick filters that act at once, one or several or none on, are <ChipGroup aria-label multiple> of <Chip value>: toggle buttons with a check mark when on. One of 2-4 views, always one chosen: SegmentedControl. Answers in a form: CheckboxGroup or RadioGroup. A long list: Combobox multiple. A label nobody presses: Tag. Never mark a pressed Button as chosen by its variant alone.",
    "A card that is pressed as a whole has one <CardAction href> or <CardAction onClick> around its title, or around your router's link; the card's other controls still work. Do not wrap a Card in a link or put onClick on it. For a card that can be chosen pass selected={true|false} on Card; CardAction announces it.",
    "A price whose last digits matter is <Price value decimals>: it draws the two pip digits large and the last one raised, and says one plain number. Never cut a price into spans yourself. A price to press is <Button variant=\"sell\" caption=\"Sell EUR\"><Price … /></Button>: caption is a small line over the label, and the label under it is never cut.",
    "A total or a headline figure that changes now and then is <RollingFigure value format> inside a Text: its digits turn to the new number. format is a useFormat format. Not for a live price, a table that updates by itself, a timer or a number someone types. It announces nothing: say a change that matters with useAnnouncer.",
    "Buttons that act on one thing and belong together, such as a split button, go in <ButtonGroup aria-label>; actions that only stand near each other go in a Toolbar or a Stack. A line between two groups of content is <Divider>, spaced by the parent's gap; in a Menu, MenuSeparator.",
    "A title, a legend or actions in the same row as a Tabs set's tab list go in <TabsBar>, a part of Tabs: one TabList or SegmentedControl plus anything else. Never wrap the tab list in a div of your own: check refuses it.",
    "Panes the user resizes are Split with two SplitPanes: <Split orientation label defaultSize><SplitPane label minSize collapsible>…</SplitPane><SplitPane label>…</SplitPane></Split>. Nest a Split in an unnamed SplitPane for a third pane. The size is the first pane's whole percent; Psi stores nothing, so keep it with size/onSizeChange. Name every leaf pane: in an AppShell each is an F6 stop. For a split filling main, set --psi-app-shell-main-padding-inline and -block to 0.",
  ],
  states: { hover: "L - 0.04", active: "L - 0.08", disabled: "element opacity var(--psi-disabled-opacity), 0.4 unless a theme sets it (keeps hue)", focus: "outline: var(--psi-focus-ring-width) solid var(--psi-{component}-focus-ring) on :focus-visible, at --psi-focus-ring-offset (outside) or --psi-focus-ring-offset-inset (inside); on an element Psi did not write, the colour is --psi-border-focus" },
  typographyDefaults: { body: "16-24-regular", compactUI: "14-20-regular", heading: "heading-24-32-medium", pageHeading: "display-24-32-medium", caption: "12-16-regular" },
  fonts: {
    roles: ["sans", "serif", "mono", "display", "heading"],
    // D195
    titles: "display is the page title's face (PageHeading) and heading the face of every title below it: Text as h2 to h4, the titles of Dialog, InlineAlert, Banner and a chart, TableCaption and TableHeaderCell. Both are the sans face until they are set. A title drawn as a p or a span takes .psi-text-heading-{size}-{line}-{weight}.",
    override: "An app may set the roles itself, for a font picker or for its own webfonts: :root { --psi-font-heading: \"Fraunces\", serif; }. On <html> only, and unlayered, inline, or in a layer declared after psi.theme, because a theme writes its roles there. Lower in the page the text does not follow.",
    parts: "Every --psi-text-* style also has -size, -line and -weight (--psi-text-14-20-medium-size), for a library that takes them apart. The face is the role: var(--psi-font-sans).",
    note: "Font roles are brand-level. The DS ships no font files: consumers load each brand's webfonts themselves.",
    brands: { ember: { archivo: "800,900 (display/sans)", ibmPlexSerif: "400 (serif)", ibmPlexMono: "400,500 (mono)" } },
    scope: "Fonts belong to the page theme, the one on <html>. The roles a nested theme names have no effect inside it, because a text style takes its face at :root. Its component tokens do apply, and may name another text style.",
  },
  motion: {
    durations: [150, 200, 350, 450, 600],
    easings,
    // D141 — pick a preset by intent; both halves alias the scale above.
    presets: Object.fromEntries(Object.entries(motionPresets).map(([name, p]) => [name, {
      duration: `var(--psi-motion-${name}-duration)`,
      ease: `var(--psi-motion-${name}-ease)`,
      aliases: `--psi-duration-${p.duration} / --psi-ease-${p.ease}`,
      intent: p.intent,
    }])),
    // D229
    spring: {
      note: `--psi-ease-spring is a spring worked out from a stiffness of ${springs.spring.stiffness} and a damping of ${springs.spring.damping}: it passes its target by ${Math.round(spring.overshoot * 100)}% and settles in ${spring.settleMs}ms. Use it through the settle preset.`,
      use: "For something that travels and lands, or that a hand lets go: a switch's thumb, the mark under a chosen tab, a panel that opens from its button, a control after a press. Only on translate, scale or rotate.",
      avoid: "Not on a colour, an opacity, a size or a clip-path: past its end each is wrong or cut off. Not for what leaves, which goes with move and does not bounce. Not on hover, and not on what changes by itself, such as a live price.",
      reverse: "Use a transition and not keyframes, so that a change of mind halfway turns back from where it is.",
      theme: "A theme sets another curve with \"motion-settle-ease\" in componentOverrides, and another time with \"motion-settle-duration\". A cubic-bezier() works everywhere. In a browser that does not know linear(), a linear() curve of your own drops the whole transition and the change is drawn at once.",
    },
    // D229
    press: {
      token: `--psi-press-give, ${pressGive}px`,
      note: "How far each side of a pressed Button, IconButton, Chip or Card with a CardAction comes in: the same distance for a small one and a wide one, a tenth of its size at most. A Switch's thumb stretches by twice as much while it is held, and by as much under a mouse. Nothing around it moves.",
      off: "0px turns it off, on any element or in a theme (\"press-give\" in componentOverrides, 0px to 4px). It is 0px under prefers-reduced-motion. A buy or sell button, a button in a ButtonGroup and a control that is disabled or busy change colour only. Rows, menu items and links in text do too: a dense screen should not shake.",
    },
    // D215: their times are in no preset, so moving them would change what
    // every app sees.
    exceptions: {
      note: "Three motions of Psi's own use the scale and not a preset, so a theme that changes a preset does not change them:",
      list: [
        { what: "Skeleton's pulse", motion: "--psi-duration-600 with --psi-ease-in-out, back and forth", why: "It never ends, and a preset is for a change that does." },
        { what: "The loader's turn (Spinner, and a busy Button or IconButton)", motion: "one and a half times --psi-duration-600, 900ms a turn, in eight steps", why: "It never ends." },
        { what: ".psi-media-tint", motion: "--psi-duration-450 with --psi-ease-soft", why: "A photo's colours come back more slowly than a control answers; the slowest preset is 350ms." },
      ],
    },
    presetRule: "Bind a preset in every transition and animation: transition: color var(--psi-motion-feedback-duration) var(--psi-motion-feedback-ease). Pick by intent, not by speed. A component's own motion tokens alias a preset's halves (--psi-app-shell-sidebar-duration: var(--psi-motion-move-duration)). The raw scale is for the exceptions: what never ends, Skeleton's pulse and the loader's turn, and .psi-media-tint.",
    reducedMotion: "Under prefers-reduced-motion every --psi-duration-* is 0.01ms, and so is every --psi-motion-* preset, which aliases the scale. That looks instant, and transitionend and animationend still fire, which they would not after 0ms. An endless animation must be turned off instead: at 0.01ms it flickers. Always drive transitions/animations with a preset or a duration token; never hardcode times. A theme's componentOverrides value for a *-duration key must be var(--psi-duration-*) or var(--psi-motion-*-duration), or the build refuses it.",
    liveContent: "A control whose colour follows live data, such as a price button, starts a transition on every update. Set --psi-motion-feedback-duration: 0s on it, or on the element around the live content; the hover fade inside goes with it.",
    recipes: {
      pulseDown: "App-level keyframe (the DS ships none): @keyframes pulse-down { 0%,100% { transform: translateY(0); opacity: .5; } 50% { transform: translateY(6px); opacity: 1; } } — drive with var(--psi-ease-in-out).",
    },
  },
  layout: {
    breakpoints: { sm: 560, md: 960 },
    note: "Breakpoints are build-time constants: import { breakpoints } from '@handamade/psi-tokens/types'. CSS vars cannot drive @media.",
    container: "Use .psi-container — max-width 1312px, gutter 40px stepping to 24px under md.",
    zIndex: { sticky: 1, nav: 100, overlay: 1000, tooltip: 1100 },
  },
  // D161 — a level is a shadow on a surface and its border, never instead of the border.
  elevation: {
    levels: {
      flat: "No shadow: the page, Card at rest, Table, an empty placeholder.",
      raised: "var(--psi-shadow-raised): Panel, Switch's thumb, a Card with hoverLift while it is lifted, a node on a canvas, your own sticky header once content scrolls under it.",
      overlay: "var(--psi-shadow-overlay): Menu, Popover, the Combobox popup, Toast, Tooltip, and anything that floats over content, transient or not, such as a pinned view or an always-visible floating control.",
      modal: "var(--psi-shadow-modal): Dialog, drawers included, over --psi-scrim-heavy.",
    },
    rule: "Bind a level through a component token (--psi-toast-shadow: var(--psi-shadow-overlay)), so one component can be changed alone. Keep the border: forced-colours mode drops box-shadow, and a bordered surface keeps its layer visible through the border (Tooltip has no border and relies on forced colours' own contrast).",
    zIndex: "Elevation is how high a surface looks; --psi-z-* is what paints over what. Usual pairs: raised and sticky with --psi-z-sticky, overlay and modal with --psi-z-overlay, a tooltip of your own with --psi-z-tooltip (Tooltip is in the top layer and reads none). Neither is derived from the other.",
    light: "One light for the page. --psi-light-x and --psi-light-y (unitless, from the light toward the page) default to 0.5 and 1: shadows fall down and a little to the right, and the top and left edges are lit. Set both on :root to move the light, from your own script if it should follow the pointer; leave it at rest under prefers-reduced-motion. A value set on an element below it does not reach the levels unless that element carries data-psi-theme. --psi-shadow-highlight: transparent on :root drops the lit edge.",
  },
  // D162 — six categorical series, solved per theme and gated.
  charts: {
    series: "--psi-chart-series-1 … --psi-chart-series-6. Solved per theme: every series clears 3:1 on the page (--psi-bg-primary) and on a Panel or Card (--psi-bg-secondary), and every pair stays apart (ΔE 7 or more) with normal vision and with protanopia, deuteranopia and tritanopia simulated. Psi's own themes are held to ΔE 7; a theme built with buildThemeCss or the MCP theme tool whose canvas allows no better still builds, with a warning naming the closest pair.",
    order: "Use the series in order, 1 to 6. The order is what keeps neighbours apart for colour-blind readers.",
    meaning: "Never use a series to mean good, bad or warning. Use --psi-chart-up, --psi-chart-down and --psi-chart-warning, each with a sign or an arrow beside the colour, because colour is never the only sign (WCAG 1.4.1). Up and down follow data-psi-direction: green-up (default), red-up or blue-up.",
    moreThanSix: "Past six categories, group the rest as Other in --psi-chart-muted, or label marks directly. Colour alone does not tell more than six apart.",
    roles: "--psi-chart-axis for tick labels, --psi-chart-grid for gridlines, --psi-chart-baseline for the zero line, --psi-chart-muted for comparison, Other and de-emphasised marks: it clears 3:1 on the page and a Panel or Card, and is told apart from the series by position and label, not hue; --psi-chart-surface for the ring around a dot.",
    surfaces: "The 3:1 guarantee covers the page and a Panel or Card. On any other surface, check the contrast yourself.",
    package: "The charts package, @handamade/psi-charts, draws BarChart, LineChart, CandlestickChart, Sparkline, Stat and ChartTable with these tokens only. A page that draws charts imports @handamade/psi-charts/styles after the five stylesheets.",
    parts: "Psi's React parts for a chart's frame: TabsBar puts the title beside the Chart/Table switch, PointTooltip shows a point's values and speaks them through announce, and Meter shows one value against a limit or a goal.",
  },
  market: {
    tokens: "Up, down, buy and sell, three tokens each: --psi-data-up for a mark or for text on the page and a Panel; --psi-fg-up for text anywhere, table rows and tints included; --psi-fill-tint-up for a wash behind text. The same names with -down, -buy and -sell. Never use success and danger for a price.",
    presets: "data-psi-direction on <html> or any element, beside data-psi-theme: green-up (default), red-up for markets where red means up, blue-up (blue and orange) for readers who cannot tell green from red. Tables and charts follow. Buy (blue) and sell (red) do not change with it.",
    meaning: "Colour is never the only sign: write +, − or an arrow, and the word Buy or Sell.",
    buttons: "Button variant=\"buy\" and variant=\"sell\" take these colours, tinted. They are for the two sides of a market, not for a purchase: Buy now in a shop is accent. The text says Buy or Sell.",
    table: "TableCell takes tone, flash (pass the number: the cell flashes when it rises or falls) and bar (a share from 0 to 1 behind the text). Text over a bar takes the row's own colour or a tone, not --psi-fg-secondary. A blotter or a watch list that people work in is <Table grid>, with arrow keys between its cells. Past a few hundred rows give Table rows={ids} and TableBody a function: only the rows in view are drawn. Rows in groups with subtotals are TableGroupRow. Columns that people resize and reorder are Table columns with resizableColumns, movableColumns and onColumnsChange, never a handle of your own; a wall of tiles takes useGridKeys().",
  },
  // D234 — three, worked out from the theme's accent and page, and gated along their whole length.
  gradients: {
    use: "A class on any element or on a Panel, never colours by hand: .psi-gradient-hero for the header of a landing page (it fades into the page), .psi-gradient-promo for the one loud surface of a page, .psi-gradient-feature for a quiet surface that can repeat. Each sets the background and the text colour; padding, corners and size are yours. In your own CSS: background: var(--psi-gradient-promo).",
    text: "Checked at every point, not only at the ends. Hero and feature: --psi-fg-primary, --psi-fg-secondary, --psi-fg-accent and the focus ring, so Text, headings, Link and every Button work as on the page. Promo: --psi-fg-on-accent alone; Text, PageHeading, Link, and outline and ghost buttons on it take that colour by themselves.",
    promo: "The main action on a promo is <Button variant=\"neutral\">, a second one is outline, ghost or a Link. Not accent, which disappears into it, and not a subtle or danger variant. A Panel, a Card, a field or a table does not go on it, unless it carries data-psi-theme with the theme's name, which gives it the page's colours back.",
    not: "Not behind a form, a table, a chart or long text, not on a Button, a Tag or a status, and not as a sign of meaning. One promo on a page. A page of an app rarely needs any.",
    brand: "A theme made with buildThemeCss, psi-theme or the MCP theme tool gets its own three, whatever its accent. To choose an end yourself, set gradientPromoTo (or any gradientHero*, gradientPromo*, gradientFeature* From or To) in overrides; a theme whose own end hides the text does not build. Build a theme file made before 0.51.0 again before you use a gradient on it.",
    plain: "In forced colours and in print there is no gradient, and the text is the page's.",
  },
  recipes: {
    mediaTint: "Apply .psi-media-tint to media elements; the brand defines --psi-media-tint. Hover/focus reveals true color over --psi-duration-450 --psi-ease-soft.",
    tabularNumerals: "Apply .psi-tabular to numeric content for fixed-width digits; --psi-font-variant-numeric is tabular-nums. Table's numeric columns bind the token directly rather than via the utility class.",
    sectionHeader: "SectionHeader ships as a recipe, not a component (v1.2 non-goal): baseline-aligned flex row — mono annotation (--psi-text-mono-14-20-regular, --psi-fg-accent) + h2 (.psi-display-32-32-extrabold) + optional trailing meta, border-bottom var(--psi-border-width) solid var(--psi-border-faint), padding-bottom var(--psi-space-20).",
  },
  tags: {
    accentRule:
      "Tags are passive labels and do not count against 'one accent per visual group' — that rule governs interactive emphasis (buttons/CTAs).",
    badges: {
      highlight: "accent-subtle",
      meta: "neutral-subtle",
      status: "success | warning | danger",
    },
    statusTag:
      "A status is StatusTag, not Tag: the same colours plus a shape per status, tinted by default. Tag keeps its status variants for a label whose colour only supports the word.",
    tagApi:
      'On Tag, subtle is a boolean prop, not part of the variant union: accent-subtle is spelled variant="accent" subtle (Tag variants: neutral | accent | success | warning | danger).',
  },
  geometry: {
    sizes: [24, 32, 40, 48],
    label: {
      paddingInline: [8, 12, 16, 20],
      paddingInlineIcon: [6, 8, 12, 16],
      iconSize: [12, 16, 20, 24],
      gap: [4, 8, 8, 8],
      font: ["12-16-medium", "14-20-medium", "16-24-medium", "18-28-medium"],
    },
    value: {
      paddingInline: [8, 8, 12, 16],
      font: ["12-16-regular", "14-20-regular", "16-24-regular", "18-28-regular"],
    },
    components: {
      Button: "label",
      IconButton: "height-only",
      Input: "value",
      Select: "value",
      Combobox: "value",
      FileInput: "value",
      NumberInput: "value",
      DatePicker: "value",
      DateRangePicker: "value",
    },
    note:
      "Per-size geometry is data, not CSS literals. Arrays are indexed by sizes[]. Read a value as --psi-control-{size}-{prop} for the label ramp and --psi-control-value-{size}-{prop} for the value ramp; components alias these as --psi-{component}-{size}-{prop}, which is the layer to override. The value ramp is one step tighter than the label ramp because a left-aligned value wants less air than a centred label.",
    iconInset:
      "A leading icon sits one step closer to the edge than text — an icon is a solid shape with no side bearing. Applied by .size{n}:has(> svg:first-child) on Button. IconButton is height-only: it is square with padding 0, so no padding/gap/font token applies to it.",
    iconSize:
      "A direct svg child of a Button renders at --psi-button-{size}-icon-size, half the button's height (12/16/20/24 at 24/32/40/48), whatever the icon's own size prop: CSS width and height beat the attributes an icon writes. Pass icons without a size. A wrapped icon is not sized, as it gets no inset. IconButton does not bind the ramp; its icon keeps its own size (20 by default).",
    labelMaxWidth:
      "A label wrapped in a direct <span> is capped by --psi-button-label-max-width, default none, and ends in an ellipsis past the cap. Set the token on your own class; it is size-invariant. A bare text label is not capped (wrap it, as a trailing icon already requires). The full text stays the accessible name, and Psi adds no title.",
    iconInsetLimits:
      "The selector matches on element order, and :first-child ignores text nodes. Two consequences. (1) An icon wrapped in a <span> never matches — fails safe, no inset; set --psi-button-{size}-padding-inline-icon yourself. (2) A TRAILING icon (<Button>Next<IconChevronRight /></Button>) makes the svg the first ELEMENT child, so the rule fires and narrows the start (text) side while the icon keeps full padding — the inverse of the intent. CSS cannot tell the two apart without a DOM signal. Put the icon first, or override --psi-button-{size}-padding-inline-icon to match --psi-button-{size}-padding-inline to disable the inset.",
    law:
      "The control ramp obeys a law, checked in CI: heights are the size scale 24/32/40/48; label padding ÷ height rises with size within 0.33–0.42; font size ÷ height falls within 0.375–0.5; gap is 4 at 24 and 8 above; value padding never exceeds label padding; radius is size-invariant. A component that adds a size row must fit it.",
    density:
      "Dense screens: put data-psi-density=\"compact\" on the root or a region, not size={24} on every control. Without a size prop, Button, IconButton, CopyButton, FileTrigger, Input, NumberInput, DatePicker, DateRangePicker, Textarea, Select, FileInput, SegmentedControl, Chip, Skeleton, Table, Tabs, Combobox (with multiple too), Pagination and CursorPagination take the 24 row there, Tag and StatusTag are 20 and a day of a Calendar is 24; Field labels drop to 12/16; the spacing of Field, FieldStack, Grid, NavTree, AppShell, Card, Panel, Dialog, Menu, Popover, Breadcrumb, Banner, InlineAlert and Toast tightens by 0.75, snapped to the spacing scale; so do the height of a NavBar (64 to 48) and the space from a tab list to its panel (--psi-tabs-panel-gap, 16 to 12). Charts keep the height you give them; their titles, axes and tables tighten. A size or gap you pass still wins. data-psi-density=\"default\" inside restores default. A nested data-psi-density=\"default\" restores the registry defaults, so it also undoes a token override set on an ancestor wrapper. A themed region (data-psi-theme) inside a compact region should carry data-psi-density=\"compact\" itself if its theme overrides control ramp rows. Reading text and the text of a message stay 14/20; Stack, Toolbar, Tooltip, Checkbox, Radio and Switch do not change. To keep a person's choice without a flash on load and pass it to the app's other windows, see the guide remember-choices. SegmentedControl's 24 row draws its outline as an inset ring with no inset padding, so its segments are 24 × 24; Table's 24 row gives the selection checkbox a 24 × 24 target.",
    radius:
      "Control radius is size-invariant — it does NOT ride the size ramp, because border-radius sits on each component's base rule and all four sizes resolve to radius-8. One dial, --psi-control-radius, is the layer to override, aliased per component: --psi-button-radius (Button, and IconButton via the same token), --psi-input-radius, --psi-select-radius, --psi-checkbox-box-radius, and --psi-tooltip-radius. Checkbox and Tooltip cap themselves with min(var(--psi-control-radius), var(--psi-radius-4)) and min(…, var(--psi-radius-6)) respectively so neither over-rounds a small object — and both follow a sharper theme down: --psi-control-radius: var(--psi-radius-0) squares every control, Checkbox and Tooltip included. Tag and Switch stay --psi-radius-full: pill-ness is component identity, not theme expression. A theme retunes every control's shape by setting --psi-control-radius once. Psi now has two radius dials, not one: --psi-control-radius (here, for interactive controls) and --psi-surface-radius (for elevated surfaces — Dialog, Panel, Menu, Popover). --psi-card-radius sits on neither dial, so a theme that retunes controls or surfaces leaves Card at its own default of radius-8.",
    // D189 — a surface inside a surface, with padding between them.
    nestedCorners: {
      rule: "Outer radius = inner radius + padding, so the two curves run parallel: an 8 inside a 16 at 8px padding. The border counts as part of the padding. With more padding than the outer radius the corners no longer read as a pair, and each surface keeps its own: a Panel at 24px padding stays 12 whatever it holds. Set the pair through component tokens (--psi-panel-radius, --psi-panel-padding, --psi-card-radius).",
      pairs: [
        { inner: 4, padding: 4, outer: 8 },
        { inner: 8, padding: 4, outer: 12 },
        { inner: 12, padding: 4, outer: 16 },
        { inner: 6, padding: 6, outer: 12 },
        { inner: 4, padding: 8, outer: 12 },
        { inner: 8, padding: 8, outer: 16 },
        { inner: 4, padding: 12, outer: 16 },
      ],
    },
    // D189 — "off" as a token, for an app that forbids literal values.
    off: "Turn a component token off with a token: --psi-radius-0 (0px) for a radius, --psi-transparent for any -bg, -fg or -border. nav-tree-item-bg-current: var(--psi-transparent) drops the current entry's surface. Not for what must stay visible: a field's border, a menu's or a dialog's surface, a focus ring; the gates do not catch those. A line goes away with its width, not its colour: navbar-border-width: 0 also frees its pixel.",
  },
} as const;
