import { useCallback, useEffect, useLayoutEffect, useState } from "react";
import { isBrandVector, type BrandVector, type DerivedPair } from "@handamade/psi-tokens/generate";

import { settleSpread, spread } from "./spread";

export const MODE_KEY = "psi-theme";
export const BRAND_KEY = "psi-brand";

export type Mode = "light" | "dark";

export interface StoredBrand {
  vector: BrandVector;
  /** Resolved custom properties of both members, so a boot script can paint
   * the one its page is in before `generate/` is available (D209). Rewritten by
   * the homepage whenever they drift. A brand stored before D209 has one
   * member's, as `cache` with its `mode`; the other member's is then empty. */
  caches: BrandCaches;
}

export type BrandCaches = Record<Mode, Record<string, string>>;

function isMode(value: unknown): value is Mode {
  return value === "light" || value === "dark";
}

/** Remove every inline --psi-* property the boot script or console applied.
 * Shared by readStoredBrand's rejection path and useBrand's reset — both
 * need to erase the same paint, for the same reason. */
export function clearAppliedTheme(root: HTMLElement = document.documentElement): void {
  const { style } = root;
  for (const name of Array.from(style).filter((n) => n.startsWith("--psi-"))) {
    style.removeProperty(name);
  }
  delete root.dataset.psiCustom;
}

/** Null means "nothing usable stored" — the caller falls back to the OS.
 * A stale "acme"/"ember" from the old roster lands here rather than being
 * written to data-psi-theme, where it would strand the visitor. */
export function readStoredMode(): Mode | null {
  try {
    const raw = localStorage.getItem(MODE_KEY);
    return isMode(raw) ? raw : null;
  } catch {
    return null;
  }
}

/** Self-healing: anything that fails validation is cleared, not kept. */
export function readStoredBrand(): StoredBrand | null {
  let raw: string | null;
  try {
    raw = localStorage.getItem(BRAND_KEY);
  } catch {
    return null;
  }
  if (raw === null) return null;

  try {
    const parsed = JSON.parse(raw) as { vector?: unknown; caches?: Partial<Record<Mode, unknown>>; cache?: unknown; mode?: unknown };
    if (!isBrandVector(parsed.vector)) throw new Error("invalid vector");
    const member = (mode: Mode) => {
      const cache = parsed.caches ? parsed.caches[mode] : parsed.mode === mode && parsed.cache;
      return typeof cache === "object" && cache ? (cache as Record<string, string>) : {};
    };
    return { vector: parsed.vector, caches: { light: member("light"), dark: member("dark") } };
  } catch {
    try {
      localStorage.removeItem(BRAND_KEY);
    } catch {
      /* storage unavailable */
    }
    // The boot script may already have painted this rejected vector's cache
    // onto <html> before any module — including this validator — could run.
    // Clearing the key alone leaves that paint on screen, with the reset
    // control living inside the very theme being rejected. Strip it too.
    clearAppliedTheme();
    return null;
  }
}

/** The brand worn while it cannot be stored, for as long as the page is open (D236). */
let unsaved: StoredBrand | null = null;
/** What the page wears, stored or not. */
export const wornBrand = (): StoredBrand | null => unsaved ?? readStoredBrand();

function systemMode(): Mode {
  return matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

/** Fired on `window` whenever a mode is painted, so every hook instance in
 * the document (the chrome's, the homepage's, later the theme console's)
 * follows a change made by any other. `detail` is the new mode. */
export const MODE_EVENT = "psi-site:mode";

/** The live examples a page frames look as the page does (D235). Each painted itself from storage when it
 * loaded, and hears nothing after that, so the page paints them in the step it paints itself. */
function paintFrames(): void {
  const { dataset, style } = document.documentElement;
  for (const frame of document.querySelectorAll<HTMLIFrameElement>("iframe[data-follows-page]")) {
    const root = frame.contentDocument?.documentElement;
    // A frame that has not started is an empty page: it paints itself from storage when it loads.
    if (!root?.dataset.psiTheme) continue;
    clearAppliedTheme(root);
    if (dataset.psiCustom !== undefined) {
      for (const name of Array.from(style).filter((n) => n.startsWith("--psi-"))) root.style.setProperty(name, style.getPropertyValue(name));
      root.dataset.psiCustom = "";
    }
    root.dataset.psiTheme = dataset.psiTheme;
  }
}

function applyMode(next: Mode): void {
  document.documentElement.dataset.psiTheme = next;
  // The brand's colours are inline on <html>, so they beat the theme's: swap them
  // with it (D217). The home page then paints what it derives, the same values.
  // A brand from before D209 has colours for one mode; in the other Psi's own show.
  const brand = wornBrand();
  if (brand) {
    clearAppliedTheme();
    if (Object.keys(brand.caches[next]).length > 0) applyCustomProperties(brand.caches[next]);
  }
  paintFrames();
  window.dispatchEvent(new CustomEvent<Mode>(MODE_EVENT, { detail: next }));
}

/** Follow modes painted by other instances. Callers persist BEFORE applying,
 * so a listener that re-reads storage sees the new preference. */
function useModeEvents(onMode: (mode: Mode) => void): void {
  useEffect(() => {
    const on = (e: Event) => onMode((e as CustomEvent<Mode>).detail);
    window.addEventListener(MODE_EVENT, on);
    return () => window.removeEventListener(MODE_EVENT, on);
  }, [onMode]);
}

export type ModePref = Mode | "system";

/**
 * What a mode control shows as selected. Normally the preference; but a derived
 * brand paints its own mode without persisting it, and then the preference no
 * longer describes the page: "Light" selected over a dark page. While the painted
 * mode differs from the one the preference would paint, the control shows the
 * painted mode. `system` is the OS mode.
 */
export function shownPref(pref: ModePref, mode: Mode, system: Mode): ModePref {
  const expected = pref === "system" ? system : pref;
  return expected === mode ? pref : mode;
}

/**
 * The visitor's preference, with "system" as a real choice (D133): picking it
 * removes the stored mode, so the OS-follow listener in this hook takes over
 * again. `mode` is what is painted. setModeEphemeral is for a derived brand's own
 * mode (never persisted). Following the OS lives in this hook and is not
 * persisted either: it is not a choice.
 *
 * `setPref` takes the control that was pressed, and the new mode spreads from it (D235).
 */
export function useModePref(): [ModePref, Mode, (p: ModePref, from?: Element | null) => void, (m: Mode) => void, ModePref] {
  const [pref, setPrefState] = useState<ModePref>("system");
  const [mode, setModeState] = useState<Mode>("light");
  // The OS mode, for shownPref. Null on the server and the first client render,
  // so both agree; read before paint.
  const [system, setSystem] = useState<Mode | null>(null);
  useLayoutEffect(() => {
    const stored = readStoredMode();
    const os = systemMode();
    setSystem(os);
    setPrefState(stored ?? "system");
    setModeState(stored ?? os);
  }, []);

  const setPref = useCallback((p: ModePref, from?: Element | null) => {
    setPrefState(p);
    const next = p === "system" ? systemMode() : p;
    setModeState(next);
    try {
      if (p === "system") localStorage.removeItem(MODE_KEY);
      else localStorage.setItem(MODE_KEY, p);
    } catch {
      /* storage unavailable */
    }
    // What is painted, not what was chosen: a derived brand can paint a mode of its own.
    const painted = document.documentElement.dataset.psiTheme ?? next;
    spread(from, () => applyMode(next), { from: painted, to: next });
  }, []);

  // Another instance changed the mode: follow it, and re-read the preference
  // it stored (or cleared).
  const followOther = useCallback((m: Mode) => {
    setModeState(m);
    setPrefState(readStoredMode() ?? "system");
  }, []);
  useModeEvents(followOther);

  const setModeEphemeral = useCallback((m: Mode) => {
    setModeState(m);
    applyMode(m);
  }, []);

  useEffect(() => {
    const mq = matchMedia("(prefers-color-scheme: dark)");
    const onChange = () => {
      const next: Mode = mq.matches ? "dark" : "light";
      setSystem(next);
      if (readStoredMode() !== null) return;
      setModeState(next);
      settleSpread();
      applyMode(next);
    };
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  return [pref, mode, setPref, setModeEphemeral, shownPref(pref, mode, system ?? mode)];
}

/** Fired on `window` when a brand is worn or taken off, for every hook instance in the document (D236),
 * as MODE_EVENT is for the mode. `detail` is the new brand, or null. */
export const BRAND_EVENT = "psi-site:brand";

const tellBrand = (brand: BrandVector | null) => window.dispatchEvent(new CustomEvent(BRAND_EVENT, { detail: brand }));

/** Both members' colours, as storage keeps them. */
export const cachesOf = (pair: DerivedPair): BrandCaches => ({ light: pair.light.customProperties, dark: pair.dark.customProperties });

/** Brand state. Orthogonal to mode: reset clears this and never touches that. */
export function useBrand(): {
  brand: BrandVector | null;
  setBrand: (v: BrandVector, caches: BrandCaches) => void;
  /** Stores a brand and paints its member for `mode` (D236). */
  wear: (pair: DerivedPair, mode: Mode) => void;
  reset: () => void;
} {
  // Same reason as useModePref: null on the server and on the first client
  // render, the stored vector before paint.
  const [brand, setBrandState] = useState<BrandVector | null>(null);
  useLayoutEffect(() => {
    setBrandState(readStoredBrand()?.vector ?? null);
  }, []);
  useEffect(() => {
    const on = (e: Event) => setBrandState((e as CustomEvent<BrandVector | null>).detail);
    window.addEventListener(BRAND_EVENT, on);
    return () => window.removeEventListener(BRAND_EVENT, on);
  }, []);

  const setBrand = useCallback((v: BrandVector, caches: BrandCaches) => {
    setBrandState(v);
    unsaved = null;
    try {
      localStorage.setItem(BRAND_KEY, JSON.stringify({ vector: v, caches }));
    } catch {
      unsaved = { vector: v, caches };
    }
    tellBrand(v);
  }, []);

  const wear = useCallback((pair: DerivedPair, mode: Mode) => {
    const caches = cachesOf(pair);
    setBrand(pair.vector, caches);
    // The brand before may set a property this one does not.
    clearAppliedTheme();
    applyCustomProperties(caches[mode]);
  }, [setBrand]);

  const reset = useCallback(() => {
    setBrandState(null);
    unsaved = null;
    try {
      localStorage.removeItem(BRAND_KEY);
    } catch {
      /* storage unavailable */
    }
    clearAppliedTheme();
    tellBrand(null);
  }, []);

  return { brand, setBrand, wear, reset };
}

/** Apply a derived member's properties to <html>. */
export function applyCustomProperties(props: Record<string, string>): void {
  const style = document.documentElement.style;
  for (const [name, value] of Object.entries(props)) {
    style.setProperty(name, value);
  }
  document.documentElement.dataset.psiCustom = "";
}
