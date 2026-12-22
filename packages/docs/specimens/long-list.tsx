import { LongList } from "@handamade/psi-react";
import { defineSpecimen } from "../src/specimen";

export default defineSpecimen({
  render: () => (
    <div style={{ inlineSize: 240 }}>
      <LongList aria-label="Copied parts">
        {Array.from({ length: 8 }, (_, i) => (
          <li key={i}>Copied part {i + 1} of 8</li>
        ))}
      </LongList>
    </div>
  ),
});
