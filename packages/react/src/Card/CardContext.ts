import { createContext } from "react";

/** What a Card tells its CardAction (D206): `selected`, as the Card was given it. */
export const CardContext = createContext<{ selected: boolean | undefined }>({ selected: undefined });
