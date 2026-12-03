import { FileInput } from "@handamade/psi-react";
import { defineSpecimen, type Axes } from "../src/specimen";

type P = Axes<typeof FileInput, "size" | "error" | "disabled" | "file">;

export default defineSpecimen<P>({
  columns: "size",
  extras: { chosen: { file: { name: "cards.csv" } }, error: { error: true }, disabled: { disabled: true } },
  render: (props) => (
    <div style={{ inlineSize: 260 }}>
      <FileInput aria-label="Card file" {...props} />
    </div>
  ),
});
