import { useState } from "react";
import {
  Button,
  IconChevronDown,
  Menu,
  MenuCheckboxItem,
  MenuItem,
  MenuRadioGroup,
  MenuRadioItem,
  MenuSeparator,
} from "@handamade/psi-react";

export default function MenuChoices() {
  const [open, setOpen] = useState(false);
  const [sort, setSort] = useState("newest");
  const [archived, setArchived] = useState(false);
  return (
    <Menu
      open={open}
      onClose={() => setOpen(false)}
      trigger={
        <Button variant="neutral" onClick={() => setOpen(!open)}>
          View
          <IconChevronDown aria-hidden="true" />
        </Button>
      }
    >
      <MenuRadioGroup aria-label="Sort by" value={sort} onValueChange={setSort}>
        <MenuRadioItem value="newest">Newest first</MenuRadioItem>
        <MenuRadioItem value="oldest">Oldest first</MenuRadioItem>
        <MenuRadioItem value="name">By name</MenuRadioItem>
      </MenuRadioGroup>
      <MenuSeparator />
      <MenuCheckboxItem checked={archived} onCheckedChange={setArchived}>
        Show archived
      </MenuCheckboxItem>
      <MenuSeparator />
      <MenuItem
        onSelect={() => {
          setSort("newest");
          setArchived(false);
        }}
      >
        Reset the view
      </MenuItem>
    </Menu>
  );
}
