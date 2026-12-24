import { Button, IconChevronDown } from "@handamade/psi-react";
import { defineSpecimen } from "../src/specimen";

export default defineSpecimen<{ placement?: string; width?: number }>({
  skip: [
    { prop: "placement", reason: "An overlay: the wall shows its trigger." },
    { prop: "width", reason: "An overlay: the wall shows its trigger." },
  ],
  render: () => (
    <Button variant="neutral">
      Filters
      <IconChevronDown aria-hidden="true" />
    </Button>
  ),
});
