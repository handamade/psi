import { Button } from "@handamade/psi-react";
import { defineSpecimen } from "../src/specimen";

export default defineSpecimen<{ width?: number; placement?: string }>({
  skip: [
    { prop: "width", reason: "An overlay: the wall shows its trigger." },
    { prop: "placement", reason: "An overlay: the wall shows its trigger." },
  ],
  render: () => <Button variant="neutral">Open dialog</Button>,
});
