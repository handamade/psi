import { useState } from "react";
import { Button, IconDownload, Stack } from "@handamade/psi-react";

const wait = () => new Promise((done) => setTimeout(done, 2000));

export default function ButtonBusy() {
  const [saving, setSaving] = useState(false);
  const [exporting, setExporting] = useState(false);
  return (
    <Stack direction="row" gap={8}>
      <Button
        variant="accent"
        busy={saving}
        onClick={async () => {
          setSaving(true);
          await wait();
          setSaving(false);
        }}
      >
        Save
      </Button>
      <Button
        busy={exporting}
        onClick={async () => {
          setExporting(true);
          await wait();
          setExporting(false);
        }}
      >
        <IconDownload aria-hidden="true" />
        Export
      </Button>
    </Stack>
  );
}
