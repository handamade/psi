import { createContext } from "react";

/** The `tabIndex` of the dismiss buttons in the Tags below (D173). A Combobox
 * is one Tab stop, so it sets -1. Internal on purpose: a lone Tag's button
 * must stay a tab stop, so there is no prop for it. */
export const TagDismissTabIndexContext = createContext<number | undefined>(undefined);
