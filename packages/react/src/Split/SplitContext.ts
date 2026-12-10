import { createContext } from "react";

/** What a Split tells each of its two panes (D171). */
export interface SplitPaneSlot {
  /** The id `aria-controls` names; set on the first pane only. */
  id: string | undefined;
  /** The pane is collapsed. */
  collapsed: boolean;
}

export const SplitPaneContext = createContext<SplitPaneSlot | null>(null);
