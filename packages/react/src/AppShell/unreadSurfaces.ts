/** What `main` and the surface around it are painted with: under `frameTheme`, and
 * without it (D185, D110). Each name with what the token file gives it. */
const FRAME = {
  "--psi-app-shell-frame-bg": "--psi-bg-secondary",
  "--psi-app-shell-frame-main-bg": "--psi-bg-primary",
  "--psi-app-shell-frame-main-radius": "--psi-radius-12",
};
const PLAIN = {
  "--psi-app-shell-bg": "--psi-transparent",
  "--psi-app-shell-main-bg": "--psi-transparent",
  "--psi-app-shell-main-radius": "--psi-radius-0",
};

/** What to say when the page's theme sets the names this shell does not read, and none
 * of those it does. A theme that sets both serves both kinds of shell. */
export function unreadSurfaces(el: Element, framed: boolean): string | undefined {
  const style = getComputedStyle(el);
  const value = (name: string) => style.getPropertyValue(name).trim();
  const set = (names: Record<string, string>) => Object.keys(names).filter((name) => value(name) !== value(names[name]));
  const unread = set(framed ? PLAIN : FRAME);
  if (unread.length === 0 || set(framed ? FRAME : PLAIN).length > 0) return undefined;
  const [read, why] = framed
    ? ["--psi-app-shell-frame-bg, in the frame's theme, and --psi-app-shell-frame-main-bg and --psi-app-shell-frame-main-radius", "with `frameTheme`"]
    : ["--psi-app-shell-bg, --psi-app-shell-main-bg and --psi-app-shell-main-radius", "without `frameTheme`"];
  return `AppShell: the theme sets ${unread.join(", ")}, which a shell ${why} does not read, so nothing changes. It reads ${read}.`;
}
