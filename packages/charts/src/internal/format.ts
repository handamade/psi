import type { Cell, Column } from "../types";

const MINUS = "−";

function currencyOf(column: Column): string {
  if (!column.currency) throw new Error(`Psi charts: money column "${column.key}" has no currency`);
  return column.currency;
}

/** The minor units in one major unit of a money column: 100 for EUR, 1 for JPY. 1 for other kinds. */
export function moneyUnit(column: Column, locale?: string): number {
  if (column.kind !== "money") return 1;
  const digits = new Intl.NumberFormat(locale, { style: "currency", currency: currencyOf(column) }).resolvedOptions()
    .maximumFractionDigits ?? 2;
  return 10 ** digits;
}

function grainOf(value: string, column: Column): NonNullable<Column["grain"]> {
  if (column.grain) return column.grain;
  if (/^\d{4}$/.test(value)) return "year";
  if (/^\d{4}-\d{2}$/.test(value)) return "month";
  return "day";
}

function formatTime(value: string, column: Column, locale: string | undefined, short: boolean): string {
  const grain = grainOf(value, column);
  const iso = grain === "year" ? `${value}-01-01` : grain === "month" ? `${value}-01` : value;
  const date = new Date(`${iso}T00:00:00Z`);
  const options: Intl.DateTimeFormatOptions =
    grain === "year"
      ? { year: "numeric" }
      : grain === "month"
        ? short ? { month: "short" } : { month: "short", year: "numeric" }
        : short ? { day: "numeric", month: "short" } : { day: "numeric", month: "short", year: "numeric" };
  return new Intl.DateTimeFormat(locale, { ...options, timeZone: "UTC" }).format(date);
}

/** Puts + or − before a formatted magnitude when the column is signed and the value is not zero once rounded. */
function sign(body: string, n: number, column: Column, isZero: boolean): string {
  if (!column.signed || isZero) return body;
  return `${n > 0 ? "+" : MINUS}${body}`;
}

/** A cell as text, from its column's kind (D166). Missing is "—". */
export function formatCell(value: Cell | undefined, column: Column, locale?: string): string {
  if (value === null || value === undefined) return "—";
  switch (column.kind) {
    case "money": {
      const n = Number(value);
      const unit = moneyUnit(column, locale);
      const fmt = new Intl.NumberFormat(locale, { style: "currency", currency: currencyOf(column) });
      if (!column.signed) return fmt.format(n / unit);
      return sign(fmt.format(Math.abs(n) / unit), n, column, Math.round(Math.abs(n)) === 0);
    }
    case "count": {
      const n = Number(value);
      const fmt = new Intl.NumberFormat(locale);
      if (!column.signed) return fmt.format(n);
      return sign(fmt.format(Math.abs(n)), n, column, n === 0);
    }
    case "percent": {
      const n = Number(value);
      const fmt = new Intl.NumberFormat(locale, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
      if (!column.signed) return `${fmt.format(n)}%`;
      return `${sign(fmt.format(Math.abs(n)), n, column, Math.round(Math.abs(n) * 10) === 0)}%`;
    }
    case "time":
      return formatTime(String(value), column, locale, false);
    case "label":
      return String(value);
  }
}

/** A category's label on an axis: time is shortened ("Mar"), the rest as in a cell. */
export function formatAxisLabel(value: Cell | undefined, column: Column, locale?: string): string {
  if (column.kind === "time" && value !== null && value !== undefined) return formatTime(String(value), column, locale, true);
  return formatCell(value, column, locale);
}

/** A value-axis tick: whole units, compact once the axis reaches 10,000. One style per axis. Ticks are never signed. */
export function formatTick(value: number, column: Column, domainMax: number, locale?: string): string {
  if (column.kind === "money") {
    const unit = moneyUnit(column, locale);
    const compact = Math.abs(domainMax) / unit >= 10000;
    return new Intl.NumberFormat(locale, {
      style: "currency",
      currency: currencyOf(column),
      ...(compact ? { notation: "compact", maximumFractionDigits: 1 } : { maximumFractionDigits: 0 }),
    }).format(value / unit);
  }
  if (column.kind === "count") {
    const compact = Math.abs(domainMax) >= 10000;
    return new Intl.NumberFormat(locale, compact ? { notation: "compact", maximumFractionDigits: 1 } : {}).format(value);
  }
  if (column.kind === "percent") {
    return `${new Intl.NumberFormat(locale, { minimumFractionDigits: 0, maximumFractionDigits: 1 }).format(value)}%`;
  }
  return formatCell(value, { ...column, signed: false }, locale);
}

/** Value-axis ticks. Money and count ticks land on whole units so two ticks never read the same. */
export function axisTicks(domain: [number, number], ticks: number[], column: Column, locale?: string): number[] {
  if (column.kind !== "money" && column.kind !== "count") return ticks;
  const unit = moneyUnit(column, locale);
  const whole = ticks.filter((t) => t % unit === 0);
  if (whole.length >= 2) return whole;
  return [...new Set([Math.round(domain[0] / unit) * unit, Math.round(domain[1] / unit) * unit])];
}
