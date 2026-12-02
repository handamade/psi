import { useEffect, useRef, useState } from "react";
import { Button, InlineAlert, Input, Select, Text, Toolbar } from "@handamade/psi-react";
import { THEMES } from "@handamade/psi-docs";

import { applyState } from "./apply";
import { DEFAULTS, parseState, stateToSearch, type ExploreState, type Options } from "./state";

const STATES = { rest: "At rest", hover: "Hover", focus: "Focus", pressed: "Pressed" } as const;
const THEME_LABELS = { light: "Light", dark: "Dark", acme: "Acme", ember: "Ember" } as const;

/** Mounted with client:only, so reading `location` while rendering is safe and
 * a page without JavaScript shows no dead controls. */
export function ExploreToolbar({ variants, sizes }: Options) {
  const [state, setState] = useState<ExploreState>(() => parseState(location.search, { variants, sizes }));
  const [shown, setShown] = useState<number | null>(null);
  const component = useRef<HTMLInputElement>(null);
  const set = (patch: Partial<ExploreState>) => setState((s) => ({ ...s, ...patch }));

  useEffect(() => {
    setShown(applyState(document.getElementById("explore-wall")!, state));
    history.replaceState(history.state, "", location.pathname + stateToSearch(state) + location.hash);
  }, [state]);

  return (
    <>
      <Toolbar role="search" aria-label="Filter specimens">
        <Input ref={component} type="search" aria-label="Component" placeholder="Component" value={state.q} onChange={(e) => set({ q: e.target.value })} />
        <Select aria-label="Variant" value={state.variant} onChange={(e) => set({ variant: e.target.value })}>
          <option value="">All variants</option>
          {variants.map((v) => <option key={v}>{v}</option>)}
        </Select>
        <Select aria-label="Size" value={state.size} onChange={(e) => set({ size: e.target.value })}>
          <option value="">All sizes</option>
          {sizes.map((v) => <option key={v}>{v}</option>)}
        </Select>
        <Select aria-label="State" value={state.state} onChange={(e) => set({ state: e.target.value as ExploreState["state"] })}>
          {Object.entries(STATES).map(([v, label]) => <option key={v} value={v}>{label}</option>)}
        </Select>
        <Select aria-label="Specimen theme" value={state.theme} onChange={(e) => set({ theme: e.target.value as ExploreState["theme"] })}>
          {THEMES.map((v) => <option key={v} value={v}>{THEME_LABELS[v]}</option>)}
        </Select>
      </Toolbar>
      <div role="status">
        <Text tone="secondary">{shown === null ? "" : `${shown} ${shown === 1 ? "specimen" : "specimens"}`}</Text>
      </div>
      {shown === 0 && (
        <InlineAlert
          title="No specimens match"
          action={<Button onClick={() => {
              setState({ ...DEFAULTS, state: state.state, theme: state.theme });
              // The button leaves the page with the alert; keep the keyboard user's place.
              component.current?.focus();
            }}>Clear filters</Button>}
        >
          Not every component has every variant and size.
        </InlineAlert>
      )}
    </>
  );
}
