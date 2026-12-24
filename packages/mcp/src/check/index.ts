import type { PsiIndex } from "../types.js";
import { clip } from "./literal.js";
import { withinTime } from "./limit.js";
import { emptyReport, runCheck, type Report } from "./rules.js";

export const MAX_CODE = 20_000;
/** D205: how much of the report is written out. The head keeps the full count. */
const MAX_FINDINGS = 50;
const MAX_NAMES = 20;

/** Input the tool refuses outright; reported as isError. */
export class CheckInputError extends Error {}

/** `packages` is optional: an index from before D166 has only react's
 * `exports`. So is `types`, which came with D187. */
export type CheckIndex = Pick<PsiIndex, "components" | "contracts" | "attributeSets" | "exports" | "icons"> &
  Partial<Pick<PsiIndex, "packages" | "types">>;

/** The first MAX_NAMES, and how many more there are. */
function some(items: string[], separator: string): string {
  const more = items.length - MAX_NAMES;
  return items.slice(0, MAX_NAMES).join(separator) + (more > 0 ? `${separator}and ${more} more` : "");
}

function summary(report: Report): string[] {
  const total = [...report.checked.values()].reduce((a, b) => a + b, 0);
  const names = [...report.checked.entries()].map(([name, n]) => (n > 1 ? `${name} ×${n}` : name));
  const out = [total === 0 ? "No Psi elements found." : `${total} Psi element${total === 1 ? "" : "s"}: ${names.join(", ")}.`];
  if (report.notChecked.size > 0) {
    out.push(`Not checked: ${some([...report.notChecked].map(([tag, why]) => `${clip(tag)} (${why})`), ", ")}.`);
  }
  if (report.skipped.length > 0) out.push(`Skipped: ${some(report.skipped, "; ")}.`);
  return out;
}

/** Reports Psi components, props, values, slots and accessible names in a
 * JSX snippet that do not match the manifest. Never rewrites the code.
 * `limitMs` is how long it may take. */
export function checkMarkdown(code: string, index: CheckIndex, limitMs?: number): string {
  if (code.length > MAX_CODE) {
    throw new CheckInputError(`code is ${code.length} characters; the limit is ${MAX_CODE}.`);
  }
  const done = withinTime(() => reportMarkdown(runCheck(code, index)), limitMs);
  if (done) return done.value;
  const late = emptyReport();
  late.findings.push({ line: 1, column: 1, rule: "parse", message: () => "The code takes too long to read. Check a smaller part of it." });
  return reportMarkdown(late);
}

function reportMarkdown(report: Report): string {
  const findings = [...report.findings].sort((a, b) => a.line - b.line || a.column - b.column);
  const total = findings.length;
  const more = total - MAX_FINDINGS;
  const head =
    total === 0
      ? "No problems found."
      : `${total} problem${total === 1 ? "" : "s"}${more > 0 ? `; the first ${MAX_FINDINGS} are listed` : ""}.`;
  const parts = ["# Check", head];
  if (total > 0) {
    parts.push(findings.slice(0, MAX_FINDINGS).map((f) => `- \`${f.line}:${f.column}\` **${f.rule}** ${f.message()}`).join("\n"));
  }
  if (more > 0) parts.push(`${more} more problem${more === 1 ? " is" : "s are"} not listed. Fix these and check again.`);
  parts.push("## Checked", summary(report).join("\n\n"));
  return parts.join("\n\n") + "\n";
}
