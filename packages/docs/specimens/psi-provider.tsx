import { LongList, PsiProvider } from "@handamade/psi-react";
import { defineSpecimen, type Axes } from "../src/specimen";

type P = Axes<typeof PsiProvider, "announce" | "words">;

export default defineSpecimen<P>({
  extras: {
    "with words": {
      words: { LongList: { moreLabel: (hidden) => `${hidden} weitere zeigen`, lessLabel: "Weniger zeigen" } },
    },
  },
  skip: [{ prop: "announce", reason: "Who speaks, not a look." }],
  render: (props) => (
    <PsiProvider {...props}>
      <div style={{ inlineSize: 240 }}>
        <LongList aria-label="Copied parts">
          {Array.from({ length: 8 }, (_, i) => (
            <li key={i}>Copied part {i + 1} of 8</li>
          ))}
        </LongList>
      </div>
    </PsiProvider>
  ),
});
