import { Banner } from "@handamade/psi-react";
import { defineSpecimen, type Axes } from "../src/specimen";

type P = Axes<typeof Banner, "variant" | "title">;

export default defineSpecimen<P>({
  rows: "variant",
  extras: { "no title": { title: undefined } },
  render: (props) => (
    <div style={{ inlineSize: 400 }}>
      <Banner title="Title" {...props}>Billing is read-only on Sunday.</Banner>
    </div>
  ),
});
