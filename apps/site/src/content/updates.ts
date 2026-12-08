/**
 * The website's update feed — the "CMS" for the Updates section.
 * Add new entries at the TOP. Dates are ISO (YYYY-MM-DD).
 * Curated announcements, not a changelog mirror: write an entry when a
 * change is worth telling the outside world about.
 */
export interface UpdateEntry {
  date: string;
  tag: "release" | "components" | "tokens" | "docs" | "site";
  title: string;
  body: string;
  /**
   * Optional links — absolute URLs or same-origin paths. A release entry links
   * to every docs page it changed: each component whose props or behaviour
   * changed, and each guide that was added or rewritten (D150).
   */
  links?: { label: string; href: string }[];
}

export const UPDATES: UpdateEntry[] = [
  {
    date: "2026-12-08",
    tag: "release",
    title: "0.45.0 — charts, Meter, PointTooltip and TabsBar",
    body: "Psi draws charts. A new package, @handamade/psi-charts, has BarChart (grouped or stacked, vertical or horizontal), LineChart, Sparkline, Stat and ChartTable, built on visx 4. You hand each one a typed table whose columns say what they hold, so every number and date formats itself, and money is whole minor units with a currency you must name. Every chart can switch to a table, is read point by point with the arrow keys, and tells its series apart by order, legend, marker shapes and direct labels, not by colour alone. Charts draw only with the chart colours from 0.44.0: six series in order, then Other and comparisons in --psi-chart-muted. A page that draws charts imports @handamade/psi-charts/styles after the five Psi stylesheets; a development build warns when it is missing. psi-react gains three components the charts build on and you can use on their own. Meter shows a value against a limit, such as €340 of a €500 budget, turning to warning from 90% and danger past the limit, or against a goal, in the accent until it is reached. PointTooltip is a tooltip at a point in a chart, with its own live region for what the keyboard reaches. TabsBar puts a tab list in one row with a title or a legend. One colour changes: --psi-chart-muted now aliases --psi-border-control instead of --psi-fg-tertiary, which measured under 3:1 in the light and acme themes, so Other and comparison marks look different; the chart family also gains --psi-chart-focus-ring. The MCP serves and checks the chart components. 65 components, 5 chart components, 24 patterns.",
    links: [
      { label: "BarChart", href: "/docs/components/bar-chart/" },
      { label: "LineChart", href: "/docs/components/line-chart/" },
      { label: "Sparkline", href: "/docs/components/sparkline/" },
      { label: "Stat", href: "/docs/components/stat/" },
      { label: "ChartTable", href: "/docs/components/chart-table/" },
      { label: "Meter", href: "/docs/components/meter/" },
      { label: "Tooltip", href: "/docs/components/tooltip/" },
      { label: "Tabs", href: "/docs/components/tabs/" },
      { label: "Chart colours", href: "/docs/tokens/color/" },
    ],
  },
  {
    date: "2026-12-05",
    tag: "release",
    title: "0.44.0 — elevation and chart colours",
    body: "Psi has elevation. Three shadow levels, --psi-shadow-raised, --psi-shadow-overlay and --psi-shadow-modal, sit on top of a surface and its border, never instead of the border. One light lights the page: --psi-light-x and --psi-light-y default to 0.5 and 1, so shadows fall down and a little to the right and the top and left edges are lit; set both on :root to move the light, or --psi-shadow-highlight: transparent to drop the lit edge. Menu, the Combobox popup, Toast and Tooltip take the overlay level, Dialog the modal one, and Panel, Switch's thumb and a Card with hoverLift (on hover) the raised one, each through its own token, such as --psi-menu-shadow. These components look different: each gains a shadow and a lit edge. In dark themes the shadows are near-black and stronger, because a shadow barely shows on a dark canvas. Component CSS may no longer hold a literal colour; the lint rule that enforces it found one, Switch's thumb, now a token. ui-sdk.css maps --ui-shadow to the overlay level. Psi also has chart colours: six series, --psi-chart-series-1 to --psi-chart-series-6, solved for each theme. Every series clears 3:1 on the page and on a Panel or Card, and every pair stays apart with normal vision and with protanopia, deuteranopia and tritanopia simulated. Use them in order. --psi-chart-up, -down and -warning carry meaning, and each wants a sign or an arrow beside it; --psi-chart-axis, -grid, -baseline, -muted and -surface draw the rest. A theme you build gets its own six series; if its canvas keeps two series closer than Psi's own themes allow, it still builds and warns, naming the pair. The theme tool lists a generated theme's series. 62 components, 24 patterns.",
    links: [
      { label: "Elevation", href: "/docs/tokens/layout/" },
      { label: "Chart colours", href: "/docs/tokens/color/" },
      { label: "Theming", href: "/docs/get-started/theming/" },
      { label: "Menu", href: "/docs/components/menu/" },
      { label: "Combobox", href: "/docs/components/combobox/" },
      { label: "Toast", href: "/docs/components/toast/" },
      { label: "Tooltip", href: "/docs/components/tooltip/" },
      { label: "Dialog", href: "/docs/components/dialog/" },
      { label: "Panel", href: "/docs/components/panel/" },
      { label: "Switch", href: "/docs/components/switch/" },
      { label: "Card", href: "/docs/components/card/" },
    ],
  },
  {
    date: "2026-12-04",
    tag: "release",
    title: "0.43.0 — Combobox, DescriptionList and the file control",
    body: "Psi has a file control. FileInput is a file field for a Field: Input's box and sizes, your own words, the chosen file's name, and a native input underneath that takes clicks, keys and a dropped file. FileTrigger is a Button that opens the file picker and hands you the file. A Dialog no longer closes when a file picker inside it is cancelled. Combobox's status lines say why the list is empty. The loading line shows only while there is no option to show, so a list read from a server no longer moves on every read. An empty list with nothing typed says noOptionsMessage (\"No options\"), and onAnnounce hands over each line the live region would speak, for an app with its own announcer. Breaking: loading no longer shows its line above options already on screen (use moreMessage for a line beside them), and an empty list with nothing typed now says noOptionsMessage (\"No options\") instead of emptyMessage (\"No matches\"); a custom emptyMessage still covers it unless you also set noOptionsMessage. DescriptionList's inline layout starts every value at one edge: the items share one term column, as wide as the longest term up to half the list, and --psi-description-list-term-max-width changes the cap. Inline lists look different, because values after short terms move to line up. 62 components, 24 patterns.",
    links: [
      { label: "FileInput", href: "/docs/components/file-input/" },
      { label: "FileTrigger", href: "/docs/components/file-trigger/" },
      { label: "Dialog", href: "/docs/components/dialog/" },
      { label: "Combobox", href: "/docs/components/combobox/" },
      { label: "DescriptionList", href: "/docs/components/description-list/" },
    ],
  },
  {
    date: "2026-12-03",
    tag: "release",
    title: "0.42.0 — your own controls",
    body: "A form control Psi did not write can now look and behave like one it did. The .psi-control utility draws an Input's border, hover, error, focus and disabled looks from the control's own attributes; .psi-control-input marks the focusable element inside a box, and .psi-control-borderless shows an edge only in error. useFieldControl({ native: true }) gives a native control the Field's wiring without aria-labelledby and aria-required, which it does not need. The focus-ring colour has one rule: --psi-border-focus for any element Psi did not write. The new guide, Your own controls, has all of it. Select says when its options are loading: loading shows \"Loading…\" in the closed control while there is nothing to choose or the value's option has not arrived, keeps the value meanwhile, and leaves the control enabled. loadingMessage and loadedMessage translate what it says, and announce={false} silences the live region. --psi-border-width, 1px, is the width of every border Psi draws, and yours to use. A theme may set it, at 1px or more; controls with a height token keep their height. Nothing looks different at the default, and nothing here is breaking. The docs also gain Explore, every component's variants, sizes and states on one page. 60 components, 24 patterns.",
    links: [
      { label: "Your own controls", href: "/docs/get-started/own-controls/" },
      { label: "Field", href: "/docs/components/field/" },
      { label: "Select", href: "/docs/components/select/" },
      { label: "Spacing tokens", href: "/docs/tokens/spacing/" },
      { label: "Theming", href: "/docs/get-started/theming/" },
      { label: "AppShell", href: "/docs/components/app-shell/" },
      { label: "Explore", href: "/docs/explore/" },
    ],
  },
  {
    date: "2026-12-01",
    tag: "release",
    title: "0.41.0 — values that are no longer current, and a sturdier Dialog",
    body: "Tag and Text take struck, which strikes the text and starts it with a visually hidden \"No longer current:\", because a line is not announced; struckLabel replaces the words or drops them. The .psi-struck utility strikes any other text. Tag now carries stable hooks for tests and selectors: data-psi-tag, data-variant, data-subtle and data-struck, and data-psi-tag-dismiss on its button. When a tag that holds focus is removed, focus moves to the tag now in its place, and the dismiss target is 24px with no change to the look. Dialog is harder to break: a native popover inside it gets its own Escape, it survives Activity and a Suspense re-suspend, nested dialogs share one scroll lock, and focus lost inside an open dialog goes to initialFocus or the dialog. The MCP server speaks MCP 2026-07-28 through the SDK's version 2, still answers 2025 clients, and lets clients cache its tool list for a day. Three breaking changes, each noted on its page: a dismissible Tag's button is named \"Remove\" and the tag's text, not \"Dismiss\" (pass dismissLabel=\"Dismiss\" to keep it); a Dialog's own onClick and onCancel now run before Dialog's handlers instead of replacing them; and createPsiServer returns the SDK v2 McpServer. 60 components, 24 patterns.",
    links: [
      { label: "Tag", href: "/docs/components/tag/" },
      { label: "Text", href: "/docs/components/text/" },
      { label: "Dialog", href: "/docs/components/dialog/" },
      { label: "Focus guide", href: "/docs/get-started/focus/" },
      { label: "AI guide", href: "/docs/get-started/ai/" },
    ],
  },
  {
    date: "2026-11-30",
    tag: "release",
    title: "0.40.0 — hand-backs, and the defects a consumer works around",
    body: "One focus contract: Dialog, Menu, AppShell and ToastRegion take onFocusReturn(event), called when Psi hands focus back, with where it is going and why. Focus your own element in the handler to take over, or call preventDefault() to leave focus where it is. The new Focus guide has the rule and every move. Dialog now notices a close it did not make: a <form method=\"dialog\"> submit calls onClose(\"form\"), any other outside close calls onClose(\"external\"), and if open stays true the dialog reopens instead of closing silently with the page still scroll-locked. Escape is always handled on keydown, so a second Escape no longer closes a dialog with closeOnEscape off, and only the topmost of stacked dialogs acts. A description prop renders supporting text wired to aria-describedby, and a dialog with no name warns in development. Breaking: onClose's reason gains \"form\" and \"external\", so an exhaustive switch on it needs two more cases; the Dialog page says so. Menu and Combobox no longer throw where the Popover API is missing, and NavItem warns when its router link has no children. The site and the MCP now describe the latest release, not unreleased work. 60 components, 24 patterns.",
    links: [
      { label: "Focus guide", href: "/docs/get-started/focus/" },
      { label: "Dialog", href: "/docs/components/dialog/" },
      { label: "Menu", href: "/docs/components/menu/" },
      { label: "AppShell", href: "/docs/components/app-shell/" },
      { label: "Toast", href: "/docs/components/toast/" },
      { label: "NavTree", href: "/docs/components/nav-tree/" },
      { label: "Combobox", href: "/docs/components/combobox/" },
    ],
  },
  {
    date: "2026-11-27",
    tag: "release",
    title: "0.39.0 — a Psi theme for UI SDK, and a gate that checks the focus colour",
    body: "@handamade/psi-tokens/ui-sdk.css themes UI SDK's default look with Psi's tokens: every --ui-* colour, size and font token aliases a Psi token, and UI SDK's focus ring is drawn the Psi way. It is optional: import it after UI SDK's web.css, behind the layer line the new UI SDK guide gives. ui-sdk.json lists the map, and the MCP returns the guide as guide:ui-sdk. The contrast gate now also checks the focus colour at 3:1 on both page surfaces. Every Psi theme passes, but a theme you build with @handamade/psi-tokens/theme whose focus colour is too faint now fails its build. The MCP's HTTP endpoint now takes POST only. 60 components, 24 patterns.",
  },
  {
    date: "2026-11-19",
    tag: "release",
    title: "0.38.0 — an MCP that knows the icons, and pattern presets that pass its own check",
    body: "The MCP server now indexes Psi's 38 icons: search finds one by name or by what it shows, get returns its props, and check validates them instead of skipping them. useToast() and useFieldControl() are documented from their source, with a table of what each returns. When check meets a prop it doesn't know, its hint now offers the component's own prop first: onValueChange on Combobox suggests onChange, not a DOM attribute. Each component page's variant guidance lists only the variants that component takes. Every pattern preset now passes check: a pattern declares the state it owns and the inputs its caller supplies, and its preset renders as a small component that holds that state. The destructive-confirm preset now uses a neutral Cancel and no close button, as the Dialog page recommends for a confirmation that can't be undone. 60 components, 24 patterns.",
  },
  {
    date: "2026-11-18",
    tag: "release",
    title: "0.37.0 — a sidebar that slides, motion presets, and a nested theme that keeps the page's geometry",
    body: "AppShell can animate its sidebar: sidebarMotion=\"slide\" opens and closes it over 200ms, instant under reduced motion. The default, \"instant\", keeps today's markup and look. In both modes, a sidebar that closes while it holds focus hands focus to its toggle instead of the page. Motion now has three presets, feedback, move and emphasis, each a duration and an easing named by what the motion is for, and every component transition binds one. A behaviour change for apps that nest a theme: inside an element with its own data-psi-theme, widths, padding, radii and fonts now keep the page's values instead of going back to Psi's default; colours still follow the nested theme. NavTree can draw a guide line down an open group, move the current entry's bar onto it, and colour its icons apart from their text, all through tokens. NavBar brandAlign=\"sidebar\" lines the brand up with the sidebar. Eight new navigation icons come from Lucide, and the package now ships the third-party notices its icons require. 60 components, 24 patterns.",
  },
  {
    date: "2026-11-18",
    tag: "release",
    title: "0.36.0 — a Field that wires every control, and focus that comes back",
    body: "Inside a Field, the Field's id now wins over the control's own, so a caller's id can no longer disconnect the label; set a known id on the Field with htmlFor. While the Field shows an error the control is aria-invalid, and while it is required the control is required, whatever the caller passes. Checkbox and Switch now take a Field's id, message, aria-invalid and required as Input and Select do, so spreading useFieldControl() onto them is no longer needed. The toolbar's control width now reaches the control of a top-labelled Field, so a labelled filter row is as even as an unlabelled one. A Dialog removed while open now returns focus to its opener, and a toast that held focus passes it to the next toast, then back to where it came from, instead of dropping it to the page. 60 components, 24 patterns.",
  },
  {
    date: "2026-11-18",
    tag: "release",
    title: "0.35.0 — a segmented control, and a Combobox that keeps its value",
    body: "SegmentedControl is new: a row of two to four text segments with one selected, shown by tint, label colour and a ring, never by colour alone. With value and onValueChange it is a radio group for a setting that applies at once; inside Tabs it takes the place of TabList and switches the panels. One tab stop, arrows that move and select, sizes 24 to 40, and four one-word segments fit a 320px phone. A TabPanel now hides its Tabs from its content. Combobox keeps a picked value: in single-select, Escape restores the picked label instead of clearing the text, and Enter with edited text settles it as a blur does instead of submitting the form. aria-expanded is true only while a list of options shows, and a No matches or loading line is in the input's description. Three new props: announce={false} for an app that speaks through its own announcer, valueLabel for a picked value the loaded options don't hold, and open with onOpenChange for a caller that keeps the list closed, such as after a failed read. 60 components, 24 patterns.",
  },
  {
    date: "2026-11-17",
    tag: "release",
    title: "0.34.0 — a Combobox, a Menu that scrolls, and an MCP that answers like the docs",
    body: "Combobox is new: type to filter a list and pick one value, or several shown as Tags. It ignores case and accents, takes your own filter or a server-side search with a loading state, sits in a Field with controlWidth, and submits its values with a form. It follows the ARIA combobox pattern: focus stays in the input, Enter never submits while the list is open, and every name it adds can be translated. Select no longer accepts multiple; use Combobox multiple instead. A long Menu now stops at a shared --psi-popup-max-height of 320px and scrolls, keeps focus when its focused item is removed, and lets the keyboard reach disabled items, as Tabs now does too. Tag takes dismissLabel. The MCP's get now returns each docs page's own markdown, and two new tools join it: theme derives a light and dark theme solved to WCAG AA from one colour, and check reports JSX that uses Psi's API wrongly. 58 components, 24 patterns.",
  },
  {
    date: "2026-11-17",
    tag: "release",
    title: "0.33.0 — a pager that holds still, and tables that keep focus in view",
    body: "Pagination's Previous and Next no longer move under the pointer as the page changes: the pager keeps the same slots and width on every page. At or below 560px it switches to a compact range, so 100 pages fit a 320px screen. When the page change disables the button that had focus, focus stays in the pager instead of falling to the page, in Pagination and CursorPagination. Pagination takes previousLabel and nextLabel, and Table takes selectAllLabel and selectRowLabel, so their names can be translated. A row checkbox is now named from the row's header cell or its position, never its raw id. Inside a TableContainer, a row that keyboard focus scrolls into view lands below the sticky header, not behind it. A table whose last body is empty keeps its rounded edge. 57 components, 24 patterns.",
  },
  {
    date: "2026-11-17",
    tag: "release",
    title: "0.32.0 — tables that round and scroll, counts in the navigation, and fields that fit",
    body: "Table's border now follows its rounded corner in every theme, and a sticky header or a hovered or selected first or last row stays inside the curve. TableContainer is new: it wraps a table that is wider than its space or must scroll in a fixed height, scrolls both ways, keeps the sticky header at its top, and is a named, focusable region. A numeric cell no longer wraps, and a sortable column shows its mark before it is sorted. Count is new too: a number after a label, in tabular numerals, capped at 999+, with an attention tone that never relies on colour alone. NavItem takes an icon and a count, and NavGroup an icon, coloured with the text in every state. A Field can size its control with controlWidth, from 80 to 480px, so a short value gets a short field, and a FieldStack stops at 640px through a new token. A pattern can now fill a Field's error. 57 components, 24 patterns.",
  },
  {
    date: "2026-11-16",
    tag: "release",
    title: "0.31.0 — controls you can find, and a text link",
    body: "Input, Select and Textarea now draw their border at 3:1 or better in every theme. It was 1.32:1, below what WCAG 1.4.11 asks of the edge that identifies a control. A field's border now binds --psi-border-control, the same edge as an unchecked checkbox, with a new, darker --psi-border-control-hover. An unchecked Switch's track moves to a new --psi-fill-control and clears 3:1 too, with a hover of its own. The contrast gate now checks all of them in every theme, consumer themes included, so a palette change cannot quietly undo it. Every field and switch looks a step darker. A value you set yourself still wins. Link is the new text link: accent-coloured and underlined, a heavier line on hover, and current for aria-current=\"page\". A router app passes its own link as the child, as with NavItem. The rules also live in utilities.css as .psi-link, so any anchor, rendered markdown included, can take them. Link's colour as text on Panel, Card, Dialog and Menu surfaces is gated at 4.5:1. 55 components, 24 patterns.",
  },
  {
    date: "2026-11-16",
    tag: "release",
    title: "0.30.0 — labels beside their controls, and a page heading",
    body: "A Field can put its label beside its control: labelPosition=\"start\" sets the label before the control, with the message line under the control. FieldStack lines up a whole form's labels in one column, as wide as the longest label up to 240px, and returns them above their controls when the stack is narrower than 480px. The pagination presets use it, so a pager is one line high. PageHeading is the page's one h1, at 24/32 medium in the brand's display face with margin 0, so a page sits the same distance below the header and below a banner. Its text style is also a token and a utility, --psi-text-display-24-32-medium. Every theme now declares its color-scheme, so on a dark theme the browser draws its own parts dark: a date field's picker icon, a native select's list, scrollbars. A data-psi-theme=\"dark\" region takes the dark scheme with its tokens, and resolved theme JSON gains colorScheme. A theme still paints no background. Toast, show() and ToastProvider take dismissLabel, the dismiss button's accessible name, for a translated app. 54 components, 24 patterns.",
  },
  {
    date: "2026-11-13",
    tag: "release",
    title: "0.29.0 — a frame that pads its page",
    body: "AppShell now pads the page inside it by 24px, from two new tokens, --psi-app-shell-main-padding-inline and --psi-app-shell-main-padding-block. If your page already pads itself, or is meant to fill the main region edge to edge, set both to 0. A new banner prop takes one page-level Banner or several. It renders inside main before the page, edge to edge, and scrolls with it, and the page starts below a banner exactly as it starts below the header without one. A value that renders nothing takes no space. A sidebar that shares the page's background can now be set apart by a line: --psi-app-shell-sidebar-border-width is 0 by default, and 1px draws it on the sidebar's inline-end edge in --psi-app-shell-sidebar-border. The banner is also a slot in the composition contract, so a pattern can fill it.",
  },
  {
    date: "2026-11-13",
    tag: "release",
    title: "0.28.0 — a frame with a rounded surface",
    body: "An app frame where the header and the sidebar share one colour and the main region is a surface with a rounded corner, with no CSS of your own. Three new AppShell tokens do it: --psi-app-shell-bg paints the shell's root, --psi-app-shell-main-bg paints the main region, and --psi-app-shell-main-radius rounds its top-start corner. They paint nothing by default, so a shell that sets none looks as it did. The corner stays square unless a header and a sidebar both meet the main region, so a closed sidebar leaves no notch at the viewport's edge. --psi-navbar-border-width removes the bar's line and its pixel: at 0, a 56px bar measures 56px. NavBar now sets its own text colour from --psi-navbar-fg, so plain text in a header under its own theme can be read. It used to keep the page's colour, which measured 1.11:1 as dark text on a dark bar. If an ancestor of your NavBar sets a colour other than --psi-fg-primary, set --psi-navbar-fg to keep it.",
  },
  {
    date: "2026-10-15",
    tag: "release",
    title: "0.27.0 — controls you can find, and layouts that hold",
    body: "A polish release. An unchecked checkbox or radio now draws its outline in a new border, --psi-border-control, at 3:1 or better in every theme (it was 1.32:1), and the contrast gate checks it for every theme, consumer themes included. An unchecked checkbox or radio in error outlines in the field error colour, and a checkbox inside an invalid group Field is now marked invalid too. A tooltip stays open while the pointer is on it. Two new components, Stack and Text, give pattern trees a column and a line of text, so the empty-state and feedback-form presets finally lay out. The docs now say to set the page font at your app root, on body.",
  },
  {
    date: "2026-10-15",
    tag: "release",
    title: "0.26.0 — dialogs, menus and forms that behave",
    body: "Four changes for the forms and confirmations an operator console is built from. A Dialog can open on the right control: initialFocus takes a ref and focuses it on every open, and closeOnEscape gives Escape its own setting. A consequential confirmation can start on Cancel and still answer Escape without a close button. React's autoFocus cannot do this, because the content mounts while the dialog is closed. A Menu has the full menu-button keyboard. The trigger names the menu it controls, Arrow Down and Arrow Up open it on the first or last item, and Tab closes it and moves on, reported as onClose(\"tab\"). The reasons are now exported as MenuCloseReason. A Checkbox can be indeterminate, drawn as a dash, and Table's select-all finally shows the mixed state it was always set to. And two new form controls: Textarea, with a length counter that is read with the field but never announced on each keystroke, and RadioGroup, native radios that fit Field's group mode. A feedback-form pattern puts them together. 50 components, 24 patterns.",
  },
  {
    date: "2026-10-15",
    tag: "release",
    title: "0.25.0 — room in the MCP overview",
    body: "Psi's MCP server answers an empty search with an overview of the whole system: every topic, every pattern, and at least eight components, within a fixed response budget. At 23 patterns that overview was full. Every pattern summary had already been cut to an ellipsis, and the next pattern would have pushed out a component. Each pattern row stored its id twice, once as the id and again as the title. The overview rows now drop the repeated title. That alone keeps every guarantee through 32 patterns, and the pattern summaries get their first words back. Keyword search is unchanged: its results still carry a title, and ranking still reads the full stored briefs. No component, token or stylesheet changes in this release.",
  },
  {
    date: "2026-10-15",
    tag: "release",
    title: "0.24.0 — the details an operator console runs into",
    body: "The operator portal built more screens on 0.23 and found five more gaps, all small, all closed here. A paragraph in a Banner or InlineAlert now starts on the icon's line, where it used to sit 14px low under the browser's default margin. A navigation link marked aria-current=\"true\", the entry above a screen that is not in the tree, now reads as current, by weight as well as colour. A Button sizes the icon inside it: half its height, 12 to 24px, from a token, instead of whatever size the icon happened to default to. A label wrapped in a span can be capped with --psi-button-label-max-width and ends in an ellipsis, while its accessible name stays whole. And a Menu can hold a line that is not an action, such as a build number. MenuText sits inside the menu, the keyboard skips it, and it is never hidden from assistive technology. Before any code, its place in the accessibility tree was measured in five variants. A new account-menu pattern puts it to use. 47 components, 23 patterns.",
  },
  {
    date: "2026-10-14",
    tag: "release",
    title: "0.23.0 — utilities win over components",
    body: "Psi has always promised that a utility class beats a component's own value. Until now it didn't: component CSS shipped unlayered, so <Tabs className=\"psi-gap-24\"> still rendered a 16px gap. Component CSS now sits in @layer psi.components, below psi.utilities, so the utility wins. The catch is the reason this ships alone: unlayered CSS in your app now beats every Psi component rule, whatever its specificity. A reset like button { padding: 0 } used to lose to .psi-button and now strips its padding. Move resets into a layer declared before Psi's, such as @layer psi.base, before upgrading. Overrides you meant to make can stay unlayered and no longer need to out-specify Psi. The release also adds psi-fg-* utilities, one per foreground token. 46 components, 22 patterns.",
  },
  {
    date: "2026-10-14",
    tag: "release",
    title: "0.22.0 — what the operator console found in 0.21",
    body: "The operator web portal that shaped 0.21 built its first screens on it and reported four gaps. This release closes them. The toast region is now a real landmark, and its live wrappers are no longer atomic, so a screen reader speaks the message that arrived instead of reading the whole region again. Toasts and speech-only announcements share one queue: useToast().announce() speaks without showing anything, an announcement stays for one second so its speech is not cut off, and announcements never push a visible toast out. A filter row can show an error: Toolbar align=\"start\" lines up every control under its label, the field's error line hangs below its own control, and the offset comes from two new Field-derived tokens, so it changes when Field's tokens change. And tabs and the navigation tree keep working when the app's state is off the happy path: a value that matches no tab still leaves one tab focusable, and NavItem current now marks a router link passed in as its child. 46 components, 22 patterns.",
  },
  {
    date: "2026-10-01",
    tag: "release",
    title: "0.21.0 — the first screens of an operator console",
    body: "An operator web portal held Psi to stricter rules than any earlier consumer: one announcer, every control named by visible text, required fields stated in words, lists that page by opaque token, and WCAG 2.2 AA at desktop sizes. Seven decisions close what its first four screens needed. One focus ring: width and offsets are tokens, every component binds them, and a browser test tabs through every story to prove the ring is drawn. Toasts route by politeness as well as tone, and a speech-only Announcement joins the one announcer. Field states a requirement in text and lends its wiring to custom controls through useFieldControl. Tables pass attributes through, take a focusable caption that states the range, and page by cursor with visible Previous and Next. Banner, InlineAlert, Skeleton and CopyButton show feedback without writing a live region. A filter form is a real, labelled form whose controls share one line — which surfaced that Input had been 4px taller than its size since it shipped. And an application shell: AppShell, a navigation tree, a skip link, and a NavBar that labels its links. Its main region scrolls on its own beside the header, because measured in a browser the usual scroll-padding fix left focus hidden under a sticky header. 46 components, 22 patterns.",
  },
  {
    date: "2026-09-28",
    tag: "release",
    title: "0.20.0 — ready for a strict CSP, one announcer, and a brand kept elsewhere",
    body: "The first production consumer with a strict content security policy found three things Psi could not do yet, and this release closes them. Select's chevron was a data: SVG, which default-src 'self' refuses; it is now drawn with two CSS gradient strokes, and it follows the theme instead of a hard-coded grey. A lint rule now forbids url() in any component stylesheet, so the class of bug cannot come back. Field wrote its own live region on every form; announce={false} hands announcing to an application that routes every message through one announcer, while the message still describes its control. And a brand theme could only be built inside this repository: @handamade/psi-tokens/theme and the psi-theme command now build a theme from a definition the consumer keeps in its own repo, through the same WCAG AA contrast and token-scope gates as Psi's own themes — the same code, not a copy — so a client's brand never has to ship in a public package. Four application-shell icons round it out: menu, chevron-left, log-out and SIM card.",
  },
  {
    date: "2026-08-13",
    tag: "release",
    title: "0.19.0 — a brand from a prompt, solved to AA",
    body: "@handamade/psi-tokens/generate turns a description into a real customers/<name>.ts: a light and dark pair derived from one BrandVector — hue, chroma, radius, and a name — serialized as source that survives the token build. The contract is deliberately narrow. A prompt never produces colours; it produces a vector over closed sets, so nothing reaches a rendered colour without passing the AA solver first. Each member is then solved to WCAG AA by binary-searching lightness against the same 33 pairs the build gates every committed theme on, and the derivation throws rather than return a theme that renders below AA. The accent anchor is darkened only as far as a white label needs to clear it, so that pair passes by construction instead of by escalation — at a flat lightness the worst hue on the circle rendered white-on-accent at 4.4979:1, just under AA, which is the measurement that made the anchor fix necessary. Parsing is deterministic: an FNV-1a hash seeds a PRNG, so an unrecognised description still derives a coherent brand and the same description always derives the same one. The theme console in the hero above drives all of it.",
  },
  {
    date: "2026-08-10",
    tag: "release",
    title: "0.18.0 — Toolbar stops stacking, and every pattern renders",
    body: "filter-toolbar composed a bare Input and Select directly inside Toolbar — the pattern most likely to be copy-pasted verbatim, and the one that rendered wrong. Toolbar's flex-wrap row had no width constraint on its children, so Input/Select's own width: 100% became their flex-basis and the row stacked vertically instead of reading as a toolbar. Fixed with a deliberate --psi-toolbar-control-width default; Field-wrapped usage was never affected. Separately, every composition pattern (13 today) now renders as a real, mounted Storybook story with a VR baseline, generated from the same data the documented JSX is — so a pattern's composition and its rendered layout can no longer silently drift apart.",
  },
  {
    date: "2026-08-10",
    tag: "release",
    title: "0.17.0 — a public visually-hidden utility",
    body: "Psi had no public way to hide content visually while keeping it in the accessibility tree — the technique existed only as private, byte-identical CSS duplicated across Toast, Checkbox and Switch, undocumented anywhere. .psi-sr-only ships from utilities.css, generated the same way every other utility family is, and appears in guidance.json's utilities.classes automatically. The shared recipe also adds clip-path: inset(50%) alongside the legacy clip: rect(...), a correctness fix none of the three private copies had. Toast, Checkbox and Switch now consume it — internal cleanup, no visible change.",
  },
  {
    date: "2026-08-10",
    tag: "release",
    title: "0.16.0 — Pagination clamps, and utilities are machine-readable",
    body: "Pagination given a page beyond pageCount rendered aria-current=\"page\" on nothing — assistive tech reported no current page. It now renders from an effective page clamped into [1, pageCount], warns in development, and renders no page buttons when there are no pages. And guidance.json gains utilities: all 146 utility classes, generated from the same source as the CSS, so psi-m-* and psi-p-* no longer require reading utilities.css to discover.",
  },
  {
    date: "2026-08-10",
    tag: "release",
    title: "0.15.0 — the icon roster is machine-readable",
    body: "manifest.json gains icons: string[]. The component inventory has always been queryable; the icon set was not, so anything that needed to know which glyphs exist had to read the package barrel and guess. That asymmetry is why this page could advertise a wrong icon count for six releases while the component count stayed honest — one had a source to check against and the other did not.",
  },
  {
    date: "2026-08-07",
    tag: "site",
    title: "This page is derived, and gated",
    body: "Every count here now reads from manifest.json at build time rather than being typed by hand, so a wrong number is no longer expressible. The docs-drift checker had never looked at this site at all — it printed \"34 components\" in CI beside a page that said 18. It watches the site now, along with the release feed you are reading, and a Playwright suite holds the page to the accessibility bar the components are held to.",
  },
  {
    date: "2026-08-07",
    tag: "release",
    title: "0.14.2 — IconMoreHorizontal is importable",
    body: "0.14.0 shipped the ellipsis icon and a row-actions preset that renders it, but the icon was never re-exported from the package root — so the snippet published as the canonical row-actions example was code no consumer could compile. The validator that exists to stop exactly this resolved the requirement against the source directory rather than the public export surface, where the file plainly existed. It now checks what consumers can actually import.",
  },
  {
    date: "2026-08-07",
    tag: "release",
    title: "0.14.1 — the manifest describes children",
    body: "Compound components now declare what nests inside them, and patterns can set aria-* on the elements they compose. The manifest is what agents read, so a prop it cannot describe is a prop that gets guessed.",
  },
  {
    date: "2026-08-07",
    tag: "components",
    title: "0.14.0 — DescriptionList, and patterns that render themselves",
    body: "DescriptionList/DescriptionItem give a detail drawer a real <dl> instead of a hand-rolled grid, and the composition presets became generated JSX rather than prose to copy. Plus IconMoreHorizontal, the ellipsis glyph a row-actions trigger wanted.",
  },
  {
    date: "2026-08-07",
    tag: "release",
    title: "0.13.1 — the documented stylesheet import typechecks",
    body: "import \"@handamade/psi-react/styles\" — what every doc tells you to write — was a TypeScript error for a standard TypeScript + Vite consumer. Found by installing the published packages into a scratch app, not by any in-repo gate. Both the documented and undocumented spellings now typecheck; no runtime change.",
  },
  {
    date: "2026-08-06",
    tag: "release",
    title: "0.13.0 — Tabs",
    body: "Roving keyboard, automatic activation, and a panel that stays associated with its tab. The fifth and last component the pattern catalog declared as a gap.",
  },
  {
    date: "2026-08-06",
    tag: "components",
    title: "0.12.0 — a drawer is a Dialog placement, not a component",
    body: "Dialog gains placement=\"center | inline-start | inline-end\". The inline values pin the panel full-height to that edge; modality, the focus trap, aria-modal, focus restore and the dismissal reasons are identical. Logical, so RTL flips for free — and there is no Drawer to import.",
  },
  {
    date: "2026-08-06",
    tag: "components",
    title: "0.11.0 — Toast",
    body: "Status messaging lands: variants route to the right live region — warning and danger interrupt, everything else waits its turn — a visually-hidden prefix names the severity, and a toast carrying an action gets a longer timer (10s vs 5s) so there's time to reach it. Three new status glyphs come with it.",
  },
  {
    date: "2026-08-06",
    tag: "components",
    title: "0.10.0 — the Table family and Pagination",
    body: "Six compound components on native <table> semantics, controlled-only: sorting and selection are props, and the consumer owns the state. Pagination is standalone — a numbered pager with ellipsis truncation, not a Table feature.",
    links: [{ label: "Browse the Storybook", href: "/storybook/" }],
  },
  {
    date: "2026-08-05",
    tag: "docs",
    title: "0.9.1 — search overview allocates its budget by kind",
    body: "search(\"\") used to fill topics, then patterns, then components until its budget ran out, so a growing pattern catalog was starving components off the end of the list. It now reserves a floor for components and shortens pattern summaries instead, so growth degrades gracefully rather than dropping items.",
  },
  {
    date: "2026-08-05",
    tag: "docs",
    title: "0.9.0 — the machine-readable surface widens",
    body: "The composition catalog reaches 13 patterns, five of them declaring the component they're still blocked on — Table, Pagination, Drawer, Toast, Tabs — so an agent can read the design system's own backlog instead of inferring it. IconButton's aria-label (required) and Input's type (a curated union) are both promoted into the manifest as discoverable props.",
  },
  {
    date: "2026-07-31",
    tag: "release",
    title: "0.8.0 — Menu, and shape becomes themeable",
    body: "Menu lands on the native Popover API: the top layer and light dismiss come from the platform, the roving keyboard and dismissal reasons from Psi. And the --psi-control-* family completes — height, padding, gap and font became tokens (D54–D55), then radius (D56). A customer theme can now retune control shape in one line, which Palette + SlotMap could not express before.",
    links: [{ label: "Browse the Storybook", href: "/storybook/" }],
  },
  {
    date: "2026-07-31",
    tag: "release",
    title: "0.7.2 — MIT, declared",
    body: "All three packages had been published with no license field, which npm reads as all-rights-reserved: installable, but not legally reusable — the opposite of the intent. Every package now declares MIT and ships a LICENSE in its own tarball.",
  },
  {
    date: "2026-07-21",
    tag: "release",
    title: "0.7.0 — Panel, Toolbar, and the surface family",
    body: "The shared --psi-surface-* recipe lands as tokens plus a Panel primitive (Dialog rebinds, zero visual change). Toolbar unblocks the filter-toolbar pattern — all three patterns are now live. This site's panels are the first Panel consumer.",
  },
  {
    date: "2026-07-20",
    tag: "release",
    title: "0.6.0 — composition contracts complete",
    body: "Token scopes (D46) now gate every binding at build time; three composition patterns with clarifying parameters (D47) ship in patterns.json; the D48 validator runs in every build.",
  },
  {
    date: "2026-07-19",
    tag: "release",
    title: "Psi 0.5.0 — Field, Dialog, and slot contracts",
    body: "The two components agents asked for most: Field wraps any labeled control and wires ids, aria-describedby and error state automatically; Dialog is a modal on the native top layer — focus trap and aria-modal from the platform. And the first slot contracts ship: the manifest now says what nests where, validated at build.",
    links: [{ label: "Browse the Storybook", href: "/storybook/" }],
  },
  {
    date: "2026-07-19",
    tag: "docs",
    title: "0.4.1 — the agent surface, sharpened",
    body: "A day-one consumer build found the gaps, so we fixed them the same day: the required component-CSS import is now documented everywhere, every component carries a one-line description, and the MCP index answers theme and spacing-scale questions it couldn't before.",
  },
  {
    date: "2026-07-18",
    tag: "release",
    title: "Psi 0.4.0 — the system, queryable",
    body: "@handamade/psi-mcp lands: a hosted MCP server (psi.kurkin.de/mcp) plus a local stdio mode, exposing components, tokens and guidance as search/get tools. npx @handamade/psi-mcp init writes the agent guide straight into your repo.",
  },
  {
    date: "2026-07-18",
    tag: "release",
    title: "The system has a name: Psi (Ψ)",
    body: "0.3.0 renames everything — @handamade/psi-tokens and @handamade/psi-react on npm, --psi-* custom properties, data-psi-theme. Breaking, but a one-pass find-and-replace; the migration is documented in the changelog.",
  },
  {
    date: "2026-07-08",
    tag: "site",
    title: "The design system gets a public home",
    body: "This website — built with Psi itself — plus the full Storybook, published side by side. The page you are reading is a consumer app of @handamade/psi-tokens and @handamade/psi-react.",
    links: [{ label: "Browse the Storybook", href: "/storybook/" }],
  },
  {
    date: "2026-07-06",
    tag: "docs",
    title: "AI-readable across the board",
    body: "Every package now ships llms.txt, a full prop manifest, usage guidance and DTCG token exports — point an agent at the repo and it knows the system.",
  },
  {
    date: "2026-07-04",
    tag: "components",
    title: "Generated component docs land in Storybook",
    body: "Per-component markdown docs are now emitted straight from the TypeScript source — props, theming tokens and usage rules stay in lockstep with code.",
  },
];
