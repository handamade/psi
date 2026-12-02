import { SkipLink } from "@handamade/psi-react";
import { defineSpecimen } from "../src/specimen";

// Invisible until focused: the Focus state shows it.
export default defineSpecimen({
  render: () => (
    <div style={{ inlineSize: 240, blockSize: 64 }}>
      <SkipLink href="#main">Skip to content</SkipLink>
    </div>
  ),
});
