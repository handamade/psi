import { ScrollRegion } from "@handamade/psi-react";

const steps = Array.from({ length: 24 }, (_, i) => `Copied part ${i + 1} of 24`);

export default function ScrollRegionBasic() {
  return (
    <ScrollRegion aria-label="Backup log" maxBlockSize={160} style={{ inlineSize: 320 }}>
      {steps.map((step) => (
        <div key={step}>{step}</div>
      ))}
    </ScrollRegion>
  );
}
