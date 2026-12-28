export interface ComponentPage {
  slug: string;
  title: string;
  /** members[0] is the page's main export, named after its folder. */
  members: string[];
  /** D145: hooks documented on this page, e.g. useToast on Toast's. */
  hooks?: string[];
  /** The npm package the page's members come from. Absent: @handamade/psi-react. The site's nav groups chart pages under Charts. */
  package?: "@handamade/psi-charts";
}

export const componentPages: ComponentPage[] = [
  { slug: "app-shell", title: "AppShell", members: ["AppShell", "AppShellBanner"], hooks: ["useAppShellSidebar"] },
  { slug: "split", title: "Split", members: ["Split", "SplitPane"] },
  { slug: "aspect-ratio", title: "AspectRatio", members: ["AspectRatio"] },
  { slug: "banner", title: "Banner", members: ["Banner"] },
  { slug: "button", title: "Button", members: ["Button"] },
  { slug: "button-group", title: "ButtonGroup", members: ["ButtonGroup"] },
  { slug: "breadcrumb", title: "Breadcrumb", members: ["Breadcrumb", "BreadcrumbItem"] },
  { slug: "calendar", title: "Calendar", members: ["Calendar"] },
  { slug: "card", title: "Card", members: ["Card", "CardAction"] },
  { slug: "checkbox", title: "Checkbox", members: ["Checkbox", "CheckboxGroup"] },
  { slug: "chip", title: "Chip", members: ["Chip", "ChipGroup"] },
  { slug: "combobox", title: "Combobox", members: ["Combobox"] },
  { slug: "copy-button", title: "CopyButton", members: ["CopyButton"] },
  { slug: "count", title: "Count", members: ["Count"] },
  { slug: "cursor-pagination", title: "CursorPagination", members: ["CursorPagination"] },
  { slug: "date-picker", title: "DatePicker", members: ["DatePicker", "DateRangePicker"] },
  { slug: "description-list", title: "DescriptionList", members: ["DescriptionList", "DescriptionItem"] },
  { slug: "dialog", title: "Dialog", members: ["Dialog"] },
  { slug: "divider", title: "Divider", members: ["Divider"] },
  { slug: "field", title: "Field", members: ["Field"], hooks: ["useFieldControl"] },
  { slug: "field-stack", title: "FieldStack", members: ["FieldStack"] },
  { slug: "file-input", title: "FileInput", members: ["FileInput"] },
  { slug: "file-trigger", title: "FileTrigger", members: ["FileTrigger"] },
  { slug: "grid", title: "Grid", members: ["Grid"], hooks: ["useGridKeys"] },
  { slug: "icon-button", title: "IconButton", members: ["IconButton"] },
  { slug: "inline-alert", title: "InlineAlert", members: ["InlineAlert"] },
  { slug: "input", title: "Input", members: ["Input"] },
  { slug: "link", title: "Link", members: ["Link"] },
  { slug: "menu", title: "Menu", members: ["Menu", "MenuItem", "MenuSubmenu", "MenuRadioGroup", "MenuRadioItem", "MenuCheckboxItem", "MenuSeparator", "MenuText"] },
  { slug: "meter", title: "Meter", members: ["Meter"] },
  { slug: "nav-bar", title: "NavBar", members: ["NavBar"] },
  { slug: "nav-tree", title: "NavTree", members: ["NavTree", "NavGroup", "NavItem"] },
  { slug: "number-input", title: "NumberInput", members: ["NumberInput"] },
  { slug: "page-heading", title: "PageHeading", members: ["PageHeading"] },
  { slug: "pagination", title: "Pagination", members: ["Pagination"] },
  { slug: "panel", title: "Panel", members: ["Panel"] },
  { slug: "popover", title: "Popover", members: ["Popover"] },
  { slug: "price", title: "Price", members: ["Price"] },
  { slug: "psi-provider", title: "PsiProvider", members: ["PsiProvider"], hooks: ["useAnnouncer", "useFormat", "usePsiWords"] },
  { slug: "radio-group", title: "RadioGroup", members: ["RadioGroup", "Radio"] },
  { slug: "rolling-figure", title: "RollingFigure", members: ["RollingFigure"] },
  { slug: "scroll-region", title: "ScrollRegion", members: ["ScrollRegion"] },
  { slug: "long-list", title: "LongList", members: ["LongList"] },
  { slug: "segmented-control", title: "SegmentedControl", members: ["SegmentedControl", "Segment"] },
  { slug: "select", title: "Select", members: ["Select"] },
  { slug: "skeleton", title: "Skeleton", members: ["Skeleton"] },
  { slug: "skip-link", title: "SkipLink", members: ["SkipLink"] },
  { slug: "spinner", title: "Spinner", members: ["Spinner"] },
  { slug: "stack", title: "Stack", members: ["Stack"] },
  { slug: "status-tag", title: "StatusTag", members: ["StatusTag", "StatusGlyph"] },
  { slug: "switch", title: "Switch", members: ["Switch"] },
  { slug: "table", title: "Table", members: ["Table", "TableHead", "TableBody", "TableRow", "TableGroupRow", "TableHeaderCell", "TableSortMark", "TableCell", "TableCaption", "TableContainer"] },
  { slug: "tabs", title: "Tabs", members: ["Tabs", "TabList", "Tab", "TabPanel", "TabsBar"] },
  { slug: "tag", title: "Tag", members: ["Tag"] },
  { slug: "text", title: "Text", members: ["Text"] },
  { slug: "textarea", title: "Textarea", members: ["Textarea"] },
  { slug: "toast", title: "Toast", members: ["Toast", "ToastRegion", "ToastProvider", "Announcement"], hooks: ["useToast"] },
  { slug: "toolbar", title: "Toolbar", members: ["Toolbar"] },
  { slug: "tooltip", title: "Tooltip", members: ["Tooltip", "PointTooltip"] },
  // D166: @handamade/psi-charts.
  { slug: "bar-chart", title: "BarChart", members: ["BarChart"], package: "@handamade/psi-charts" },
  { slug: "candlestick-chart", title: "CandlestickChart", members: ["CandlestickChart"], package: "@handamade/psi-charts" },
  { slug: "chart-table", title: "ChartTable", members: ["ChartTable"], package: "@handamade/psi-charts" },
  { slug: "line-chart", title: "LineChart", members: ["LineChart"], package: "@handamade/psi-charts" },
  { slug: "sparkline", title: "Sparkline", members: ["Sparkline"], package: "@handamade/psi-charts" },
  { slug: "stat", title: "Stat", members: ["Stat"], package: "@handamade/psi-charts" },
];

export interface TokenPage {
  slug: "color" | "typography" | "display" | "spacing" | "motion" | "layout";
  title: string;
  covers: string[];
}

export const tokenPages: TokenPage[] = [
  { slug: "color", title: "Color", covers: ["tokens"] },
  { slug: "typography", title: "Typography", covers: ["typography"] },
  { slug: "display", title: "Display", covers: ["display"] },
  { slug: "spacing", title: "Spacing", covers: ["scales.space", "scales.size", "scales.radius", "scales.focusRing", "scales.borderWidth", "scales.disabledOpacity"] },
  { slug: "motion", title: "Motion", covers: ["scales.motion"] },
  { slug: "layout", title: "Layout", covers: ["scales.layout", "scales.elevation"] },
];

export const GUIDE_ORDER = ["installation", "theming", "dark-mode", "ai", "sizes-and-variants", "ui-sdk", "overlays", "focus", "own-controls", "live-data", "numbers", "app-frame", "remember-choices", "forms", "shortcuts", "arrow-keys"] as const;
export type GuideId = (typeof GUIDE_ORDER)[number];
export const GUIDE_LABELS: Record<GuideId, string> = {
  installation: "Installation",
  theming: "Theming",
  "dark-mode": "Dark mode",
  ai: "Using Psi with AI",
  "sizes-and-variants": "Sizes and variants",
  "ui-sdk": "UI SDK",
  overlays: "Choosing an overlay",
  focus: "Focus",
  "own-controls": "Your own controls",
  "live-data": "Live data",
  numbers: "Numbers and dates",
  "app-frame": "App frame",
  "remember-choices": "Remember theme and density",
  forms: "Forms",
  shortcuts: "Keyboard shortcuts",
  "arrow-keys": "Arrow keys between tiles",
};
