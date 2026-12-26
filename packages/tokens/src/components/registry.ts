// Component var registry (D81: moved out of scripts/build.ts) — the D46 scope
// gate reads it, in Psi's own build and in a consumer's theme build alike.
import { bannerVars } from "./banner.js";
import { inlineAlertVars } from "./inline-alert.js";
import { linkVars } from "./link.js";
import { breadcrumbVars } from "./breadcrumb.js";
import { buttonVars } from "./button.js";
import { buttonGroupVars } from "./button-group.js";
import { skeletonVars } from "./skeleton.js";
import { skipLinkVars } from "./skip-link.js";
import { navTreeVars } from "./nav-tree.js";
import { appShellVars } from "./app-shell.js";
import { fileInputVars } from "./file-input.js";
import { inputVars } from "./input.js";
import { numberInputVars } from "./number-input.js";
import { selectVars } from "./select.js";
import { surfaceVars } from "./surface.js";
import { checkboxVars } from "./checkbox.js";
import { chipVars } from "./chip.js";
import { comboboxVars } from "./combobox.js";
import { switchVars } from "./switch.js";
import { tableVars } from "./table.js";
import { tagVars } from "./tag.js";
import { toolbarVars } from "./toolbar.js";
import { textVars } from "./text.js";
import { tooltipVars } from "./tooltip.js";
import { calendarVars } from "./calendar.js";
import { cardVars } from "./card.js";
import { chartVars } from "./chart.js";
import { controlVars } from "./control.js";
import { countVars } from "./count.js";
import { gridVars } from "./grid.js";
import { paginationVars } from "./pagination.js";
import { dialogVars } from "./dialog.js";
import { dividerVars } from "./divider.js";
import { navbarVars } from "./navbar.js";
import { panelVars } from "./panel.js";
import { pageHeadingVars } from "./page-heading.js";
import { mediaVars } from "./media.js";
import { menuVars } from "./menu.js";
import { popoverVars } from "./popover.js";
import { meterVars } from "./meter.js";
import { popupVars } from "./popup.js";
import { priceVars } from "./price.js";
import { toastVars } from "./toast.js";
import { tabsVars } from "./tabs.js";
import { fieldVars } from "./field.js";
import { descriptionListVars } from "./description-list.js";
import { textareaVars } from "./textarea.js";
import { radioGroupVars } from "./radio-group.js";
import { longListVars } from "./long-list.js";
import { scrollRegionVars } from "./scroll-region.js";
import { segmentedVars } from "./segmented.js";
import { shadowVars } from "./shadow.js";
import { splitVars } from "./split.js";
import { withDefaultSize } from "./density.js";
import { statusTagVars } from "./status-tag.js";

export const componentVars: Record<string, Record<string, string>> = {
  "app-shell": appShellVars,
  banner: bannerVars,
  breadcrumb: breadcrumbVars,
  button: withDefaultSize("button", buttonVars, 32),
  "button-group": buttonGroupVars,
  calendar: calendarVars,
  card: cardVars,
  chart: chartVars,
  checkbox: checkboxVars,
  chip: withDefaultSize("chip", chipVars, 32),
  combobox: withDefaultSize("combobox", comboboxVars, 32),
  control: controlVars,
  count: countVars,
  dialog: dialogVars,
  divider: dividerVars,
  field: fieldVars,
  "file-input": withDefaultSize("file-input", fileInputVars, 32),
  input: withDefaultSize("input", inputVars, 32),
  grid: gridVars,
  pagination: paginationVars,
  "inline-alert": inlineAlertVars,
  link: linkVars,
  media: mediaVars,
  menu: menuVars,
  meter: meterVars,
  navbar: navbarVars,
  "number-input": withDefaultSize("number-input", numberInputVars, 32),
  "page-heading": pageHeadingVars,
  panel: panelVars,
  popover: popoverVars,
  popup: popupVars,
  price: priceVars,
  "radio-group": radioGroupVars,
  "scroll-region": scrollRegionVars,
  "long-list": longListVars,
  segmented: withDefaultSize("segmented", segmentedVars, 32),
  shadow: shadowVars,
  select: withDefaultSize("select", selectVars, 32),
  split: splitVars,
  skeleton: skeletonVars,
  "nav-tree": navTreeVars,
  "skip-link": skipLinkVars,
  "status-tag": withDefaultSize("status-tag", statusTagVars, 24),
  surface: surfaceVars,
  switch: switchVars,
  table: withDefaultSize("table", tableVars, 40),
  tabs: withDefaultSize("tabs", tabsVars, 40),
  "description-list": descriptionListVars,
  tag: tagVars,
  textarea: textareaVars,
  toolbar: toolbarVars,
  text: textVars,
  toast: toastVars,
  tooltip: tooltipVars,
};
