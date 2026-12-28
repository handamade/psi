import { readStoredBrand, readStoredMode } from "../theme";

/** The three sites of one person, the same names in the same corner on each (D235). The agreement on
 * what goes in a link between them is in the decision's spec, 2026-12-28-d235-site-frame-design.md. */
export type SiteId = "portfolio" | "psi" | "lab";

export interface Site {
  id: SiteId;
  name: string;
  href: string;
  /** Opens covered when this site covers itself. The portfolio's half is not live, and its analytics
   * script posts the part after `#`: until that half reads and removes it, its link stays plain. */
  crosses?: boolean;
  /** Wears a colour the visitor chose here. */
  wears?: boolean;
}

export const HERE: SiteId = "psi";

export const SITES: readonly Site[] = [
  { id: "portfolio", name: "Portfolio", href: "https://kurkin.de/" },
  { id: "psi", name: "Psi", href: "/" },
  { id: "lab", name: "Lab", href: "https://lab.kurkin.de/", crosses: true, wears: true },
];

const HEX = /^#[0-9a-f]{6}$/;

/** What the visitor chose here, by the agreement's names. Nothing chosen, nothing in it. */
export function choice(): Record<string, string> {
  const out: Record<string, string> = {};
  const mode = readStoredMode();
  if (mode) out.theme = mode;
  const brand = readStoredBrand();
  if (brand) {
    const { hue, chroma, radius } = brand.vector;
    // Two decimals, and a hue that rounds up to 360 is 0.
    out.hue = String((Math.round(hue * 100) / 100) % 360);
    out.chroma = chroma;
    out.radius = String(radius);
    const accent = brand.caches.dark["--psi-fg-accent"]?.toLowerCase();
    if (accent && HEX.test(accent)) out.accent = accent.slice(1);
  }
  return out;
}

/** The address a link to `site` has now. `cover` is the crossing's colour, `#rrggbb`: left out, the
 * link carries the visitor's choice alone. After `#`, which a browser sends to no server. */
export function addressOf(site: Site, cover?: string): string {
  const values = site.wears ? choice() : {};
  if (site.crosses && cover && HEX.test(cover)) Object.assign(values, { from: HERE, cover: cover.slice(1) });
  const after = new URLSearchParams(values).toString();
  return after ? `${site.href}#${after}` : site.href;
}

