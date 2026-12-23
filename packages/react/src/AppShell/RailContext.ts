import { createContext } from "react";

/** D192: true for what the sidebar holds while it is a rail, which draws no
 * group's entries. `NavGroup` reads it to say so. A `Dialog` sets it back:
 * what it shows is not in the rail. */
export const RailContext = createContext(false);
