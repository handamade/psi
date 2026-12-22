import { fileURLToPath } from "node:url";

import { withDocs } from "../scripts/bake-docs.js";
import { readUpgrades } from "../scripts/read-upgrades.js";
import { buildIndex } from "../src/index-builder.js";
import type { PsiIndex } from "../src/types.js";

const pkgs = fileURLToPath(new URL("../..", import.meta.url));

export async function loadTestIndex(): Promise<PsiIndex> {
  return withDocs(
    await buildIndex({
      tokensDist: `${pkgs}tokens/dist`,
      reactDist: `${pkgs}react/dist`,
      reactDocs: `${pkgs}react/docs`,
      chartsDist: `${pkgs}charts/dist`,
      chartsDocs: `${pkgs}charts/docs`,
      version: "0.0.0-test",
      upgrades: await readUpgrades(pkgs),
    }),
  );
}
