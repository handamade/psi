import { FORCES, type ExploreState } from "./state";

const all = (root: ParentNode, selector: string) => [...root.querySelectorAll<HTMLElement>(selector)];

/** Shows the state on the server-rendered wall and returns how many cells are
 * left. The wall is static HTML, so this is the only code that touches it. */
export function applyState(wall: HTMLElement, state: ExploreState): number {
  const force = FORCES[state.state];
  const q = state.q.trim().toLowerCase();
  let shown = 0;

  for (const section of all(wall, "[data-section]")) {
    const named = section.dataset.section!.toLowerCase().includes(q);
    let left = 0;
    for (const cell of all(section, "[data-cell]")) {
      const match =
        named &&
        (!state.variant || cell.dataset.variant === state.variant) &&
        (!state.size || cell.dataset.size === state.size);
      cell.hidden = !match;
      if (match) left += 1;
    }
    for (const row of all(section, "[data-row]")) row.hidden = !row.querySelector("[data-cell]:not([hidden])");
    for (const head of all(section, "[data-head]")) {
      head.hidden = !all(section, "[data-cell]:not([hidden])").some((c) => c.dataset.column === head.dataset.head);
    }
    section.hidden = left === 0;
    shown += left;
  }

  for (const scope of all(wall, "[data-explore-scope]")) {
    scope.dataset.psiTheme = state.theme;
    scope.dataset.psiForce = force;
  }
  for (const frame of wall.querySelectorAll<HTMLIFrameElement>("iframe[data-frame]")) {
    const src = `${frame.dataset.frame}?${new URLSearchParams({ theme: state.theme, force })}`;
    if (frame.getAttribute("src") !== src) frame.setAttribute("src", src);
  }
  return shown;
}
