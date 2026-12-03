import { FileTrigger } from "@handamade/psi-react";
import { defineSpecimen, type Axes } from "../src/specimen";

type P = Axes<typeof FileTrigger, "variant" | "size">;

export default defineSpecimen<P>({
  rows: "variant",
  columns: "size",
  render: (props) => (
    <FileTrigger onFileSelect={() => {}} {...props}>
      Restore
    </FileTrigger>
  ),
});
