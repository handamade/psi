import { createContext } from "react";

export type ChipSize = 24 | 32 | 40 | 48;

/** What a ChipGroup gives its Chips (D206). */
export interface ChipGroupContextValue {
  values: readonly string[];
  toggle: (value: string) => void;
  disabled: boolean;
  size: ChipSize | undefined;
}

export const ChipGroupContext = createContext<ChipGroupContextValue | null>(null);
