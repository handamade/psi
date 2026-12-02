import { Toast } from "@handamade/psi-react";
import { defineSpecimen, type Axes } from "../src/specimen";

type P = Axes<typeof Toast, "variant" | "politeness" | "onDismiss">;

export default defineSpecimen<P>({
  rows: "variant",
  extras: { dismissible: { onDismiss: () => {} } },
  skip: [{ prop: "politeness", reason: "How it is announced, not a look." }],
  render: (props) => <Toast {...props}>Changes saved.</Toast>,
});
