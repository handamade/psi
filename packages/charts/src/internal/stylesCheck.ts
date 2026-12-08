const MESSAGE =
  "Psi charts: a chart rendered without its stylesheet. Import \"@handamade/psi-charts/styles\" after the five Psi stylesheets; without it every chart is unstyled.";
let checked = false;

/** Development only, once per page: warns when the charts stylesheet is missing (D166), the failure D68 was. */
export function checkStyles(el: Element): void {
  if (checked || process.env.NODE_ENV === "production") return;
  checked = true;
  if (getComputedStyle(el).getPropertyValue("--psi-chart-styles").trim() !== "1") console.warn(MESSAGE);
}

/** For tests: the check has run. */
export function markStylesChecked(): void {
  checked = true;
}

/** For tests: run the check again. */
export function resetStylesCheck(): void {
  checked = false;
}
