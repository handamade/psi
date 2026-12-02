import { THEMES, type ThemeName } from "@handamade/psi-docs";

/** The `data-psi-force` value each State option sets. A pressed control is also hovered. */
export const FORCES = { rest: "", hover: "hover", focus: "focus-visible", pressed: "hover active" } as const;
export type Force = keyof typeof FORCES;

export interface ExploreState {
  q: string;
  variant: string;
  size: string;
  state: Force;
  theme: ThemeName;
}
export interface Options {
  variants: string[];
  sizes: string[];
}

export const DEFAULTS: ExploreState = { q: "", variant: "", size: "", state: "rest", theme: "light" };

/** A value that does not exist is dropped, never an error. */
export function parseState(search: string, options: Options): ExploreState {
  const params = new URLSearchParams(search);
  const pick = <T extends string>(key: string, allowed: readonly T[], fallback: T): T =>
    allowed.find((v) => v === params.get(key)) ?? fallback;
  return {
    q: params.get("q") ?? DEFAULTS.q,
    variant: pick("variant", options.variants, DEFAULTS.variant),
    size: pick("size", options.sizes, DEFAULTS.size),
    state: pick("state", Object.keys(FORCES) as Force[], DEFAULTS.state),
    theme: pick("theme", THEMES, DEFAULTS.theme),
  };
}

/** "" or "?size=32&theme=dark": defaults are left out. */
export function stateToSearch(state: ExploreState): string {
  const params = new URLSearchParams();
  for (const key of Object.keys(DEFAULTS) as Array<keyof ExploreState>) {
    if (state[key] !== DEFAULTS[key]) params.set(key, state[key]);
  }
  const text = params.toString();
  return text && `?${text}`;
}
