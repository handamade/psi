import { Tag } from "@handamade/psi-react";
import { defineSpecimen, type Axes } from "../src/specimen";

type P = Axes<typeof Tag, "variant" | "subtle" | "struck" | "onDismiss">;

export default defineSpecimen<P>({
  rows: "variant",
  extras: { subtle: { subtle: true }, struck: { struck: true }, dismissible: { onDismiss: () => {} } },
  render: (props) => <Tag {...props}>Berlin</Tag>,
});
