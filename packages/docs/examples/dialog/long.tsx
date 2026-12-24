import { useState } from "react";
import { Button, Dialog, Text } from "@handamade/psi-react";

const changes = Array.from({ length: 24 }, (_, i) => `Change ${i + 1}: a limit was raised and approved by two people.`);

export default function DialogLong() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="neutral" onClick={() => setOpen(true)}>
        Show changes
      </Button>
      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        title="Changes this month"
        footer={
          <Button variant="accent" onClick={() => setOpen(false)}>
            Mark as read
          </Button>
        }
      >
        {changes.map((change) => (
          <Text key={change}>{change}</Text>
        ))}
      </Dialog>
    </>
  );
}
