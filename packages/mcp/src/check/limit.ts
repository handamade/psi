import { createContext, Script } from "node:vm";

/** How long one check may take. Real code takes milliseconds. */
export const MAX_MS = 3_000;

let context: { work?: () => unknown } | undefined;
const script = new Script("work()");

/** Runs `work`, and stops it after `ms` (D205). The parser takes twice as long
 * for each further level of `<T>({x=<T>({x=…`, so 200 characters can take
 * hours, and no limit on the length helps. `vm` is here for its clock, not as
 * a sandbox: it stops running code from outside, whatever the code is doing.
 * Null when time ran out. */
export function withinTime<T>(work: () => T, ms = MAX_MS): { value: T } | null {
  context ??= createContext({});
  context.work = work;
  try {
    return { value: script.runInContext(context, { timeout: ms }) as T };
  } catch (e) {
    if ((e as { code?: string } | null)?.code === "ERR_SCRIPT_EXECUTION_TIMEOUT") return null;
    throw e;
  } finally {
    context.work = undefined;
  }
}
