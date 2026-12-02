import { IconButton, IconCopy } from "@handamade/psi-react";
import { defineSpecimen } from "../src/specimen";

export default defineSpecimen<{ placement?: string }>({
  skip: [{ prop: "placement", reason: "An overlay: the wall shows its trigger." }],
  render: () => (
    <IconButton aria-label="Copy link" variant="ghost">
      <IconCopy aria-hidden="true" />
    </IconButton>
  ),
});
