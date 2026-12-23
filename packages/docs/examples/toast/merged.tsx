import { useState } from "react";
import { Button, ToastProvider, useToast } from "@handamade/psi-react";

function FillButton() {
  const toast = useToast();
  const [filled, setFilled] = useState(0);
  const fill = () => {
    const next = filled + 5;
    setFilled(next);
    // The same key: one toast that counts, not one for each press.
    toast.show({ key: "fills", variant: "success", message: `${next} orders filled.` });
  };
  return <Button variant="neutral" onClick={fill}>Fill 5 orders</Button>;
}

export default function ToastMerged() {
  return (
    <ToastProvider aria-label="Example notifications for orders">
      <FillButton />
    </ToastProvider>
  );
}
