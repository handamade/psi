import type { Cell, Column, PartialLabels, Row, TypedTable } from "../types";
import { currencyOf } from "./format";

/** A column by key. Throws for an unknown key, and for a money column with no currency, whatever its cells hold. */
export function column(data: TypedTable, key: string): Column {
  const found = data.columns.find((c) => c.key === key);
  if (!found) throw new Error(`Psi charts: column "${key}" is not in the data`);
  if (found.kind === "money") currencyOf(found);
  return found;
}

const has = (object: object, key: string) => Object.prototype.hasOwnProperty.call(object, key);

/** A row's own cell: a key such as "constructor" is not every object's. */
export function cellAt(row: Row, key: string): Cell | undefined {
  return has(row, key) ? row[key] : undefined;
}

/** A cell as a number, or null when there is none to draw: missing, not finite, or text that is not a number. A decimal in a string, as an API sends a rate, is one. */
function read(row: Row, key: string): number | null {
  const cell = cellAt(row, key);
  if (typeof cell === "number") return Number.isFinite(cell) ? cell : null;
  if (typeof cell !== "string" || !/^\s*[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?\s*$/i.test(cell)) return null;
  const n = Number(cell);
  return Number.isFinite(n) ? n : null;
}

export function numberAt(row: Row, key: string): number {
  return read(row, key) ?? 0;
}

/** Nothing to draw: the mark is left out, as a gap in a line. */
export function isMissing(row: Row, key: string): boolean {
  return read(row, key) === null;
}

export function isNumeric(c: Column): boolean {
  return c.kind === "money" || c.kind === "count" || c.kind === "rate" || c.kind === "percent";
}

/** The caller's name for a column, if it gave one. */
export function givenLabel(labels: Record<string, string>, key: string): string | undefined {
  return (has(labels, key) && labels[key]) || undefined;
}

/** A column's name: the caller's label for it, or its key in sentence case. "last_year" and "lastYear" are both "Last year"; capitals of their own stay, as in "eurUSD" and "kWh". */
export function headerLabel(c: Column, labels: Record<string, string>): string {
  const given = givenLabel(labels, c.key);
  if (given) return given;
  let words = c.key.replace(/_/g, " ");
  if (/^[a-z]/.test(words)) {
    words = words
      .replace(/([A-Z])([A-Z][a-z])/g, "$1 $2")
      .replace(/(?!^)([a-z0-9])([A-Z][a-z]|[A-Z]{2,}(?![a-z]))/g, "$1 $2")
      .replace(/ ([A-Z][a-z0-9]+)(?= |$)/g, (word) => word.toLowerCase());
  }
  return words.charAt(0).toUpperCase() + words.slice(1);
}

export function isPartialRow(data: TypedTable, i: number): boolean {
  return data.partial?.rows.includes(i) ?? false;
}

/** " (so far)" for the row cut off by today, " (part)" for other incomplete rows, "" otherwise. */
export function partialSuffix(data: TypedTable, i: number, labels: PartialLabels): string {
  if (data.partial?.current === i) return ` (${labels.current})`;
  return isPartialRow(data, i) ? ` (${labels.other})` : "";
}
