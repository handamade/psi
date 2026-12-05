import { CopyButton, Stack, Text } from "@handamade/psi-react";
import { closestPair } from "@handamade/psi-tokens/generate";
import { useMemo } from "react";
import { allRows, contextFor } from "../colour/grid.js";
import { solvePick } from "../colour/solve.js";
import { paletteSnippet, recipeSnippet, snippetHeader } from "../state/snippets.js";
import type { LabState } from "../state/types.js";

export function CopyOut({ state }: { state: LabState }) {
  const ctx = useMemo(() => contextFor(state.theme, state.surface, allRows(state.theme, state.rows, state.rowOrder, state.picks)), [state]);
  const solved = state.picks.map((p) => solvePick(p, ctx));
  const worst = solved.length >= 2 ? closestPair(solved.map((s) => s.hex)) : null;
  const header = snippetHeader(state.theme, state.surface, worst);
  const palette = paletteSnippet(state.picks, solved, header, ctx.direction, ctx.surfaces);
  const recipes = recipeSnippet(state.picks, solved, header);
  return (
    <section aria-label="Copy the set">
      <Stack gap={8}>
        <Text weight="medium">Palette anchors</Text>
        <pre className="lab-snippet">{palette}</pre>
        <CopyButton value={palette} label="Copy palette anchors" variant="neutral" />
        <Text weight="medium">Recipes</Text>
        <pre className="lab-snippet">{recipes}</pre>
        <CopyButton value={recipes} label="Copy recipes" variant="neutral" />
      </Stack>
    </section>
  );
}
