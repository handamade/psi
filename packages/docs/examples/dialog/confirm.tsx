import { useId, useState } from "react";
import { Button, Dialog, Text } from "@handamade/psi-react";

export default function DialogConfirm() {
  const [open, setOpen] = useState(false);
  const consequenceId = useId();
  return (
    <>
      <Button variant="danger" onClick={() => setOpen(true)}>
        Delete project
      </Button>
      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        title="Delete this project?"
        aria-describedby={consequenceId}
        dismissible={false}
        closeOnEscape
        footer={
          <>
            <Button variant="neutral" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button variant="danger" onClick={() => setOpen(false)}>
              Delete
            </Button>
          </>
        }
      >
        <Text id={consequenceId}>This removes the project and its history. It cannot be undone.</Text>
      </Dialog>
    </>
  );
}
