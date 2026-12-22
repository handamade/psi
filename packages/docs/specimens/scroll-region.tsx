import { ScrollRegion } from "@handamade/psi-react";
import { defineSpecimen, type Axes } from "../src/specimen";

type P = Axes<typeof ScrollRegion, "maxBlockSize">;

export default defineSpecimen<P>({
  skip: [{ prop: "role", reason: "How it is announced, not a look." }],
  extras: { "maxBlockSize 80": { maxBlockSize: 80 } },
  render: (props) => (
    <div style={{ inlineSize: 240 }}>
      <ScrollRegion aria-label="Backup log" {...props}>
        {Array.from({ length: 8 }, (_, i) => (
          <div key={i}>Copied part {i + 1} of 8</div>
        ))}
      </ScrollRegion>
    </div>
  ),
});
