// D208: CLAUDE.md's "Specs and plans" line says which decision numbers are
// taken, and is what the next session reads before it claims one. It is written
// by hand and fell behind (D150 to D205 needed eight corrections). Pure, so it
// tests without files.

/** Older specs name their numbers in many ways; from here on each spec's title
 * and file name has its own. */
export const FIRST = 75;

/**
 * The numbers in "(decision log **D1–D163, D165–D209** in the specs)", or null.
 *
 * @param {string} text
 * @returns {Set<number> | null}
 */
export function claimedRange(text) {
  const list = /decision log \*\*([^*]+)\*\*/.exec(text)?.[1];
  if (!list) return null;
  const numbers = new Set();
  for (const part of list.split(",")) {
    const m = /^\s*D(\d+)(?:\s*[–-]\s*D(\d+))?\s*$/.exec(part);
    if (!m) return null;
    for (let n = Number(m[1]); n <= Number(m[2] ?? m[1]); n++) numbers.add(n);
  }
  return numbers;
}

/**
 * The numbers a spec owns: those of its file name (`-d208-`) and of its title
 * (`# … (D208)`). A number only mentioned in the text is not owned.
 *
 * @param {string} file
 * @param {string} text
 * @returns {number[]}
 */
export function specNumbers(file, text) {
  const title = /^# .*$/m.exec(text)?.[0] ?? "";
  return [
    ...[...file.matchAll(/(?:^|-)d(\d+)(?=[-.])/g)].map((m) => Number(m[1])),
    // "D210–D212" is three of them.
    ...[...title.matchAll(/\bD(\d+)(?:\s*[–-]\s*D(\d+))?\b/g)].flatMap((m) => {
      const first = Number(m[1]);
      return Array.from({ length: Math.max(1, Number(m[2] ?? first) - first + 1) }, (_, i) => first + i);
    }),
  ];
}

/**
 * What is wrong between the line and the specs, one sentence each.
 *
 * @param {string} claudeMd
 * @param {{ file: string, text: string }[]} specs
 * @returns {string[]}
 */
export function rangeProblems(claudeMd, specs) {
  const claimed = claimedRange(claudeMd);
  if (!claimed) return ['CLAUDE.md: no readable range after "decision log", such as **D1–D163, D165–D209**'];
  const owner = new Map();
  const shared = [];
  for (const { file, text } of specs) {
    for (const n of new Set(specNumbers(file, text))) {
      if (n < FIRST) continue;
      if (owner.has(n)) shared.push(`D${n} is taken twice, by ${owner.get(n)} and by ${file}; the later one needs the next free number`);
      owner.set(n, file);
    }
  }
  return [
    ...shared,
    ...[...owner].filter(([n]) => !claimed.has(n)).sort(([a], [b]) => a - b)
      .map(([n, file]) => `CLAUDE.md: the decision range leaves out D${n}, which ${file} has`),
    ...[...claimed].filter((n) => n >= FIRST && !owner.has(n)).sort((a, b) => a - b)
      .map((n) => `CLAUDE.md: the decision range says D${n} is taken, and no spec has it in its name or title`),
  ];
}
