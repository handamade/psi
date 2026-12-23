import { createContext } from "react";

/** D192: true for what the sidebar holds while it is a rail, which draws no
 * group's entries. `NavGroup` reads it to say so, unless it is in a popover or
 * a dialog, which the rail does not reach. */
export const RailContext = createContext(false);
