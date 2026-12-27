/** D221: the list behind a table that draws only the rows in view. */

/** One row of a `Table`'s `rows`: its id, or an object where there is more to say. */
export type TableListRow =
  | string
  | {
      /** The row's id, as in `TableRow`'s `rowId`. */
      id: string;
      /** A `TableGroupRow`: "select all" leaves it out, and the rows after it are its
       * members, one level deeper. */
      group?: boolean;
      /** How deep the row is, from 1. Needed for groups in groups only. */
      level?: number;
    };

export const idOf = (row: TableListRow): string => (typeof row === "string" ? row : row.id);

export const isGroup = (row: TableListRow): boolean => typeof row !== "string" && row.group === true;

/** What is read off a list once, for as long as it is the same list. */
export interface TableList {
  rows: readonly TableListRow[];
  hasGroups: boolean;
  /** The depth of each row; null when the list says nothing of depth. */
  levels: Uint8Array | null;
  /** The ids of the rows that are no groups. */
  members: () => readonly string[];
  /** The place of the group a row is in, or -1. */
  parentOf: (index: number) => number;
  /** Where a row is among the rows of its group, or among the outermost ones, from 1,
   * and how many of those there are. A browser can count only what is drawn. */
  amongOf: (index: number) => { position: number; setSize: number };
  /** `hint` is where the row was last. */
  indexOf: (id: string, hint?: number) => number;
}

/** For each row its position in its group, and the row that began the group's count. */
function countSets(levels: Uint8Array): { positions: Uint32Array; sets: Uint32Array; sizes: Uint32Array } {
  const positions = new Uint32Array(levels.length);
  const sets = new Uint32Array(levels.length);
  const sizes = new Uint32Array(levels.length);
  // The set that is open at each level.
  const open: number[] = [];
  for (let i = 0; i < levels.length; i++) {
    const level = levels[i];
    open.length = Math.min(open.length, level + 1);
    const set = (open[level] ??= i);
    sets[i] = set;
    positions[i] = ++sizes[set];
  }
  return { positions, sets, sizes };
}

export function readList(rows: readonly TableListRow[]): TableList {
  let hasGroups = false;
  let deep = false;
  let plain = true;
  for (const row of rows) {
    if (typeof row === "string") continue;
    plain = false;
    if (row.group) hasGroups = true;
    if (row.level !== undefined) deep = true;
  }
  let levels: Uint8Array | null = null;
  if (hasGroups || deep) {
    levels = new Uint8Array(rows.length);
    // The depth of a row that does not say it.
    let next = 1;
    for (const [i, row] of rows.entries()) {
      const own = typeof row === "string" ? undefined : row.level;
      const group = isGroup(row);
      levels[i] = own ?? (group ? 1 : next);
      if (group) next = levels[i] + 1;
    }
  }
  let counted: ReturnType<typeof countSets> | undefined;
  let members: readonly string[] | undefined;
  return {
    rows,
    hasGroups,
    levels,
    members: () => (members ??= plain ? (rows as readonly string[]) : rows.filter((row) => !isGroup(row)).map(idOf)),
    parentOf(index) {
      if (!levels) return -1;
      let i = index - 1;
      while (i >= 0 && levels[i] >= levels[index]) i--;
      return i;
    },
    amongOf(index) {
      if (!levels) return { position: index + 1, setSize: rows.length };
      const { positions, sets, sizes } = (counted ??= countSets(levels));
      return { position: positions[index], setSize: sizes[sets[index]] };
    },
    indexOf: (id, hint = -1) => (hint >= 0 && hint < rows.length && idOf(rows[hint]) === id ? hint : plain ? rows.indexOf(id) : rows.findIndex((row) => idOf(row) === id)),
  };
}
