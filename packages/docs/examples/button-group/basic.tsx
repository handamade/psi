import { Button, ButtonGroup } from "@handamade/psi-react";

export default function ButtonGroupBasic() {
  return (
    <ButtonGroup aria-label="Invoice">
      <Button>Copy</Button>
      <Button>Move</Button>
      <Button>Archive</Button>
    </ButtonGroup>
  );
}
