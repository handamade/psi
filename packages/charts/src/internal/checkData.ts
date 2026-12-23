import { parseTime } from "@handamade/psi-react";
import type { TypedTable } from "../types";
import { cellAt } from "./columns";

/** What is wrong with the data and can still be drawn (D187): two columns with one key, and a time that cannot be read, by column and row. For development; the caller logs it. */
export function checkData(data: TypedTable, keys: string[]): string[] {
  if (process.env.NODE_ENV === "production") return [];
  const warnings: string[] = [];
  const seen = new Set<string>();
  for (const { key } of data.columns) {
    if (seen.has(key)) warnings.push(`Psi charts: two columns have the key "${key}". The first is used.`);
    seen.add(key);
  }
  for (const key of new Set(keys)) {
    const column = data.columns.find((c) => c.key === key);
    if (column?.kind !== "time") continue;
    const row = data.rows.findIndex((r) => {
      const cell = cellAt(r, key);
      return cell !== null && cell !== undefined && parseTime(cell, column) === null;
    });
    if (row < 0) continue;
    warnings.push(
      `Psi charts: "${String(cellAt(data.rows[row]!, key))}" in time column "${key}", row ${row}, cannot be read and prints "–". Write a date as "2026-03-02", a time as "2026-03-02T14:05Z" or as milliseconds since 1970.`,
    );
  }
  return warnings;
}
