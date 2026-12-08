import type { Cell, Column, PartialLabels, Row, TypedTable } from "../types";
import { currencyOf } from "./format";

/** A column by key. Throws for an unknown key, and for a money column with no currency, whatever its cells hold. */
export function column(data: TypedTable, key: string): Column {
  const found = data.columns.find((c) => c.key === key);
  if (!found) throw new Error(`Psi charts: column "${key}" is not in the data`);
  if (found.kind === "money") currencyOf(found);
  return found;
}

export function numberAt(row: Row, key: string): number {
  const v: Cell | undefined = row[key];
  return typeof v === "number" ? v : 0;
}

export function isMissing(row: Row, key: string): boolean {
  return row[key] === null || row[key] === undefined;
}

export function isNumeric(c: Column): boolean {
  return c.kind === "money" || c.kind === "count" || c.kind === "percent";
}

/** A column's name: the caller's label for it, or its key in sentence case. */
export function headerLabel(c: Column, labels: Record<string, string>): string {
  const given = labels[c.key];
  if (given) return given;
  const words = c.key.replace(/_/g, " ");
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
