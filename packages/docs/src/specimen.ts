import type { ComponentProps, ElementType, ReactNode } from "react";

import type { ExportInfo } from "./types.js";

/** The props a specimen's cells may set: picked from the component's own, so a
 * renamed prop fails the typecheck. */
export type Axes<C extends ElementType, K extends keyof ComponentProps<C>> = Partial<Pick<ComponentProps<C>, K>>;

export interface Skip {
  prop: string;
  /** Left out: the whole prop is skipped. */
  value?: string | number;
  /** Why the wall does not show it. */
  reason: string;
}

/** One docs page's grid on /docs/explore/ (D154). The axis values come from
 * manifest.json, never from the specimen file. */
export interface Specimen<P extends object = object> {
  rows?: keyof P & string;
  columns?: keyof P & string;
  render: (props: P) => ReactNode;
  /** Named sets of props, shown once each at the component's defaults. */
  extras?: Record<string, P>;
  skip?: Skip[];
  /** Rendered in an iframe: it brings landmarks or answers to the viewport. */
  frame?: boolean;
  /** Needs JavaScript to look right. */
  hydrate?: boolean;
}

export const defineSpecimen = <P extends object>(specimen: Specimen<P>): Specimen<P> => specimen;

export interface Cell {
  /** "button/accent/32", "button/+disabled", "dialog/default". */
  id: string;
  /** "accent, 32". */
  label: string;
  props: Record<string, unknown>;
  row: string;
  column: string;
  /** What the filters compare: the value shown, or the component's default. */
  variant: string | null;
  size: string | null;
}

export interface Grid {
  rows: string[];
  columns: string[];
  cells: Cell[];
}

/** `24 | 32` or `"a" | "b"` as values; null when the type is anything else or
 * has a single value. */
export function literalValues(type: string): Array<string | number> | null {
  const values = type.split(" | ").map((part) => {
    if (/^\d+$/.test(part)) return Number(part);
    return part.match(/^"([^"]*)"$/)?.[1] ?? null;
  });
  return values.length > 1 && values.every((v) => v !== null) ? (values as Array<string | number>) : null;
}

function axis(info: ExportInfo, prop: string | undefined, skip: Skip[]): Array<string | number | null> {
  if (prop === undefined) return [null];
  const found = info.props.find((p) => p.name === prop);
  const values = found && literalValues(found.type);
  if (!values) throw new Error(`specimen ${info.name}: "${prop}" is not a prop with literal values in manifest.json`);
  return values.filter((v) => !skip.some((s) => s.prop === prop && s.value === v));
}

const defaultOf = (info: ExportInfo, prop: string): string | null => {
  const p = info.props.find((q) => q.name === prop);
  if (!p || !literalValues(p.type) || p.default === null) return null;
  // The manifest repeats a discriminated union's default, one line per member.
  return String(p.default).split("\n")[0];
};

export function expandSpecimen(slug: string, info: ExportInfo, specimen: Specimen): Grid {
  const skip = specimen.skip ?? [];
  for (const s of skip) if (!s.reason.trim()) throw new Error(`specimen ${info.name}: skip "${s.prop}" has no reason`);
  const rows = axis(info, specimen.rows, skip);
  const columns = axis(info, specimen.columns, skip);

  const cell = (id: string, label: string, row: string, column: string, props: Record<string, unknown>): Cell => ({
    id: `${slug}/${id}`,
    label,
    props,
    row,
    column,
    variant: props.variant === undefined ? defaultOf(info, "variant") : String(props.variant),
    size: props.size === undefined ? defaultOf(info, "size") : String(props.size),
  });

  const cells = rows.flatMap((r) =>
    columns.map((c) => {
      const parts = [r, c].filter((v) => v !== null).map(String);
      const props: Record<string, unknown> = {};
      if (specimen.rows && r !== null) props[specimen.rows] = r;
      if (specimen.columns && c !== null) props[specimen.columns] = c;
      return cell(parts.join("/") || "default", parts.join(", ") || "default", String(r ?? ""), String(c ?? ""), props);
    }),
  );
  // An extra is drawn at the defaults, so it sits under the column its props
  // give, else the columns prop's default, else under none in particular ("").
  const shown = columns.filter((c) => c !== null).map(String);
  const extraColumn = (props: object): string => {
    if (!specimen.columns) return "";
    const own = (props as Record<string, unknown>)[specimen.columns];
    if (own !== undefined) return String(own);
    const fallback = defaultOf(info, specimen.columns);
    return fallback !== null && shown.includes(fallback) ? fallback : "";
  };
  const extras = Object.entries(specimen.extras ?? {}).map(([name, props]) =>
    cell(`+${name}`, name, `+${name}`, extraColumn(props), { ...props }),
  );
  return {
    rows: [...rows.map((r) => String(r ?? "")), ...extras.map((e) => e.row)],
    columns: columns.map((c) => String(c ?? "")),
    cells: [...cells, ...extras],
  };
}

/** Literal values of the export's props that no cell shows, that are not the
 * default and that no `skip` explains: `["variant=ghost"]`. */
export function uncovered(info: ExportInfo, specimen: Specimen, grid: Grid): string[] {
  return info.props.flatMap((p) =>
    (literalValues(p.type) ?? [])
      .filter((v) => defaultOf(info, p.name) !== String(v))
      .filter((v) => !grid.cells.some((c) => c.props[p.name] === v))
      .filter((v) => !(specimen.skip ?? []).some((s) => s.prop === p.name && (s.value === undefined || s.value === v)))
      .map((v) => `${p.name}=${v}`),
  );
}
