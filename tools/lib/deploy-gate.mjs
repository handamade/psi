// D150: whether Vercel builds a deployment. Production waits until no
// changeset with a bump is pending, so psi.kurkin.de and the hosted MCP
// describe the latest npm release, never `main` partway through a milestone.
// Every other deployment (previews) always builds. Kept pure so it tests
// without a file system; tools/vercel-ignore.mjs feeds it real data.
//
// Vercel runs the ignore step before `pnpm install`, so this file and
// release-status.mjs must import nothing outside node:*.
import { changesetBump, isChangesetFile } from "./release-status.mjs";

/**
 * @param {{ vercelEnv?: string, changesets: { file: string, text: string }[] }} input
 * @returns {{ build: boolean, reason: string }}
 */
export function shouldBuild({ vercelEnv, changesets }) {
  if (vercelEnv !== "production") {
    return { build: true, reason: `deploy-gate: ${vercelEnv || "unset"} deployment; always built` };
  }
  const pending = changesets
    .filter((c) => isChangesetFile(c.file) && changesetBump(c.text) !== null)
    .map((c) => c.file)
    .sort();
  if (pending.length === 0) {
    return { build: true, reason: "deploy-gate: no pending changeset; production follows this release" };
  }
  const noun = pending.length === 1 ? "changeset" : "changesets";
  return {
    build: false,
    reason: `deploy-gate: ${pending.length} pending ${noun} (${pending.join(", ")}); production waits for the release`,
  };
}
