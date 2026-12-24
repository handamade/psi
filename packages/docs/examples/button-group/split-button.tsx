import { useState } from "react";
import { Button, ButtonGroup, IconButton, IconChevronDown, Menu, MenuItem } from "@handamade/psi-react";

export default function SplitButton() {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);
  return (
    <ButtonGroup aria-label="Send invoice">
      <Button variant="accent">Send</Button>
      <Menu
        open={open}
        onClose={close}
        placement="bottom-end"
        trigger={
          <IconButton
            variant="accent"
            aria-label="More ways to send"
            aria-expanded={open}
            onClick={() => setOpen(!open)}
          >
            <IconChevronDown size={16} aria-hidden="true" />
          </IconButton>
        }
      >
        <MenuItem onSelect={close}>Send a copy to me</MenuItem>
        <MenuItem onSelect={close}>Schedule</MenuItem>
      </Menu>
    </ButtonGroup>
  );
}
