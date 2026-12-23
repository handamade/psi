/** Building an Intl formatter costs about 35µs and using one 0.4µs, so each is kept by its locale and options (D187).
 * Emptied when full: a list of locales on a server cannot grow it for ever. */
const LIMIT = 500;
const kept = new Map<string, Intl.NumberFormat | Intl.DateTimeFormat>();

export function cachedFormatters(): number {
  return kept.size;
}

function keep<T extends Intl.NumberFormat | Intl.DateTimeFormat>(key: string, build: () => T): T {
  const found = kept.get(key);
  if (found) return found as T;
  const built = build();
  if (kept.size >= LIMIT) kept.clear();
  kept.set(key, built);
  return built;
}

export function numberFormatter(locale: string | undefined, options: Intl.NumberFormatOptions): Intl.NumberFormat {
  return keep(`n|${locale ?? ""}|${JSON.stringify(options)}`, () => new Intl.NumberFormat(locale, options));
}

export function dateFormatter(locale: string | undefined, options: Intl.DateTimeFormatOptions): Intl.DateTimeFormat {
  return keep(`d|${locale ?? ""}|${JSON.stringify(options)}`, () => new Intl.DateTimeFormat(locale, options));
}
