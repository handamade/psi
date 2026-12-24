import { Button, ButtonGroup, IconButton, IconChevronDown } from "@handamade/psi-react";
import { defineSpecimen, type Axes } from "../src/specimen";

type P = Axes<typeof ButtonGroup, "fill">;

export default defineSpecimen<P>({
  extras: { fill: { fill: true } },
  render: (props) => (
    <div style={{ inlineSize: 240 }}>
      <ButtonGroup aria-label="Invoice" {...props}>
        <Button>Send</Button>
        <Button>Copy</Button>
        <IconButton aria-label="More">
          <IconChevronDown size={16} aria-hidden="true" />
        </IconButton>
      </ButtonGroup>
    </div>
  ),
});
