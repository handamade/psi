import type { BrandVector } from "@handamade/psi-tokens/generate";

import { heading, type Turn } from "../spread";

/** What a brand's spread goes from and to, apart from a mode's. A brand without its own colors is one from the home page. */
const key = (name = "") => `brand:${name}`;
const keyOf = (brand: BrandVector | null) => key(brand ? (brand.anchors ? brand.name : "?") : undefined);

/** Whether the page wears exactly this brand: a prompt can make a theme of the same name. */
export const wears = (brand: BrandVector | null, made: BrandVector): boolean =>
  brand?.name === made.name && JSON.stringify(brand.anchors) === JSON.stringify(made.anchors);

/** What a press on this brand's control does. While colors still spread, it answers to where they are going. */
export function turnOf(brand: BrandVector | null, made: BrandVector): { off: boolean; turn: Turn } {
  const going = heading();
  const off = going?.startsWith("brand:") ? going === key(made.name) : wears(brand, made);
  return { off, turn: { from: keyOf(brand), to: off ? key() : key(made.name) } };
}

export const backTurn = (brand: BrandVector | null): Turn => ({ from: keyOf(brand), to: key() });
