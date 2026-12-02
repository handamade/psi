import { Textarea } from "@handamade/psi-react";
import { defineSpecimen, type Axes } from "../src/specimen";

type P = Axes<typeof Textarea, "error" | "disabled" | "maxLength">;

export default defineSpecimen<P>({
  extras: { counter: { maxLength: 200 }, error: { error: true }, disabled: { disabled: true } },
  render: (props) => (
    <div style={{ inlineSize: 240 }}>
      <Textarea aria-label="Note" placeholder="Note" {...props} />
    </div>
  ),
});
