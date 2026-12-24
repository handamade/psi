import { useState } from "react";
import { Button, IconChevronDown, Menu, MenuItem, MenuSeparator, MenuSubmenu } from "@handamade/psi-react";

export default function MenuWithSubmenu() {
  const [open, setOpen] = useState(false);
  const [folder, setFolder] = useState("Inbox");
  return (
    <Menu
      open={open}
      onClose={() => setOpen(false)}
      trigger={
        <Button variant="neutral" onClick={() => setOpen(!open)}>
          In {folder}
          <IconChevronDown aria-hidden="true" />
        </Button>
      }
    >
      <MenuItem href="#message">Open the message</MenuItem>
      <MenuSubmenu label="Move to">
        <MenuItem onSelect={() => setFolder("Inbox")}>Inbox</MenuItem>
        <MenuItem onSelect={() => setFolder("Archive")}>Archive</MenuItem>
      </MenuSubmenu>
      <MenuSeparator />
      <MenuItem variant="danger" onSelect={() => setFolder("Bin")}>
        Delete
      </MenuItem>
    </Menu>
  );
}
