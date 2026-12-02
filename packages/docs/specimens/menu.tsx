import { Button, IconChevronDown } from "@handamade/psi-react";
import { defineSpecimen } from "../src/specimen";

export default defineSpecimen<{ placement?: string }>({
  skip: [{ prop: "placement", reason: "An overlay: the wall shows its trigger." }],
  render: () => (
    <Button variant="neutral">
      Actions
      <IconChevronDown aria-hidden="true" />
    </Button>
  ),
});
