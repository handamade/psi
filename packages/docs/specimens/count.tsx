import { Count } from "@handamade/psi-react";
import { defineSpecimen, type Axes } from "../src/specimen";

type P = Axes<typeof Count, "tone">;

export default defineSpecimen<P>({ rows: "tone", render: (props) => <Count value={12} {...props} /> });
