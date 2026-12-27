import type { MouseEvent, SyntheticEvent } from "react";

import { toHex } from "../lib/to-hex";
import { coverFrom, drawsWhileLeaving } from "./leave";
import { addressOf, HERE, SITES, type Site } from "./sites";

/** The page's accent, as `#rrggbb`. */
function accent(): string | undefined {
  const probe = document.createElement("span");
  document.body.append(probe);
  const hex = toHex("var(--psi-fill-accent)", probe)?.slice(0, 7);
  probe.remove();
  return hex;
}

/** Portfolio, Psi and Lab (D235). Links like any other: a press writes what the visitor chose into the
 * address first, so a new tab and a copied link have it too, and a plain click also starts the crossing. */
export function SiteNames() {
  const write = (site: Site) => (event: SyntheticEvent<HTMLAnchorElement>) => {
    event.currentTarget.href = addressOf(site);
  };
  const go = (site: Site) => (event: MouseEvent<HTMLAnchorElement>) => {
    const link = event.currentTarget;
    link.href = addressOf(site);
    const elsewhere = event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey;
    if (!site.crosses || elsewhere || !drawsWhileLeaving()) return;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const colour = accent();
    if (!colour) return;
    link.href = addressOf(site, colour);
    coverFrom(link, colour);
  };
  return (
    <ul className="site-names">
      {SITES.map((site) => (
        <li key={site.id}>
          <a href={site.href} aria-current={site.id === HERE || undefined} data-site-mark={site.id === HERE ? "" : undefined}
            onPointerDown={write(site)} onFocus={write(site)} onContextMenu={write(site)} onClick={go(site)}>
            {site.name}
          </a>
        </li>
      ))}
    </ul>
  );
}
