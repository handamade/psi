import { Textarea } from "@handamade/psi-react";
import { defineSpecimen, type Axes } from "../src/specimen";

type P = Axes<typeof Textarea, "size" | "error" | "disabled" | "maxLength">;

export default defineSpecimen<P>({
  columns: "size",
  extras: { counter: { maxLength: 200 }, error: { error: true }, disabled: { disabled: true } },
  render: (props) => (
    <div style={{ inlineSize: 160 }}>
      <Textarea aria-label="Note" placeholder="Note" {...props} />
    </div>
  ),
});
