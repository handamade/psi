import { appendFileSync } from "node:fs";
import type { FullConfig, FullResult, Reporter, Suite } from "@playwright/test/reporter";

interface Tally {
  passed: number;
  failed: number;
  /** Came out both ways: right when run again. */
  flaky: string[];
  /** The run was stopped before they had ended. */
  unfinished: string[];
  skipped: Map<string, string[]>;
  known: Map<string, string[]>;
}

/** A sweep over every story is hundreds of names with one reason. */
const listed = (names: string[]) => [
  ...names.slice(0, 40).map((n) => `  - ${n}`),
  ...(names.length > 40 ? [`  - and ${names.length - 40} more`] : []),
];

/** D218: how many behaviour specs each browser ran, and which it did not run or
 * is known to fail, each with its reason. A skip or a known failure that gives
 * no reason fails the run: a check that stops checking has to say so. */
export default class BrowserReport implements Reporter {
  private suite?: Suite;

  onBegin(_config: FullConfig, suite: Suite) {
    this.suite = suite;
  }

  private tally() {
    const browsers = new Map<string, Tally>();
    const unexplained: string[] = [];
    for (const test of this.suite?.allTests() ?? []) {
      const browser = test.parent.project()?.name || "chromium";
      let tally = browsers.get(browser);
      if (!tally) {
        tally = { passed: 0, failed: 0, flaky: [], unfinished: [], skipped: new Map(), known: new Map() };
        browsers.set(browser, tally);
      }
      const name = `${test.location.file.split("/").pop()}: ${test.title.replace(/ ?@interaction/, "")}`;
      const last = test.results.at(-1);
      const add = (to: Map<string, string[]>, type: string) => {
        const reason = last?.annotations.find((a) => a.type === type)?.description?.trim();
        if (!reason) unexplained.push(`${browser}, ${name}`);
        const key = reason || "NO REASON GIVEN";
        to.set(key, [...(to.get(key) ?? []), name]);
      };
      if (!last || last.status === "interrupted") tally.unfinished.push(name);
      else if (last.status === "skipped") add(tally.skipped, "skip");
      else if (test.outcome() === "unexpected") tally.failed += 1;
      else if (test.expectedStatus === "failed") add(tally.known, "fail");
      else tally.passed += 1;
      if (test.outcome() === "flaky") tally.flaky.push(name);
    }
    return { browsers, unexplained };
  }

  onEnd(): Promise<{ status?: FullResult["status"] } | undefined> {
    const { browsers, unexplained } = this.tally();
    const lines: string[] = [];
    const count = (m: Map<string, string[]>) => [...m.values()].reduce((n, names) => n + names.length, 0);
    for (const [browser, t] of browsers) {
      const [skipped, known] = [count(t.skipped), count(t.known)];
      const ran = t.passed + t.failed + known;
      lines.push(`### ${browser}: ${ran} of ${ran + skipped + t.unfinished.length} behaviour specs ran`, "");
      lines.push(`${t.passed} passed, ${t.failed} failed, ${known} failed as known, ${skipped} skipped.`, "");
      if (t.flaky.length > 0) lines.push(`- Right only when run again (${t.flaky.length})`, ...listed(t.flaky));
      if (t.unfinished.length > 0) lines.push(`- Not run to the end (${t.unfinished.length})`, ...listed(t.unfinished));
      for (const [title, group] of [["Known to fail", t.known], ["Skipped", t.skipped]] as const) {
        for (const [reason, names] of group) lines.push(`- ${title} (${names.length}): ${reason}`, ...listed(names));
      }
      lines.push("");
    }
    if (process.env.PSI_SWEEPS === "skip") {
      lines.push("Not in this run: the sweeps, three specs for each story, marked `@sweep`. CI runs them on `main`.", "");
    }
    if (unexplained.length > 0) {
      lines.push("### Skipped or known to fail without a reason", "", ...unexplained.map((n) => `- ${n}`), "");
    }
    const text = lines.join("\n");
    console.log(`\n${text}`);
    if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${text}\n`);
    return Promise.resolve(unexplained.length > 0 ? { status: "failed" } : undefined);
  }
}
