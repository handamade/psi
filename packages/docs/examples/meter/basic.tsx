import { Meter } from "@handamade/psi-react";

/** Budgets against their limits, and a savings goal. */
export default function MeterBasic() {
  return (
    <div style={{ display: "grid", gap: 16, inlineSize: "20rem" }}>
      <Meter label="Groceries" value={340} max={500} valueText="€340 of €500" />
      <Meter label="Dining" value={540} max={500} valueText="€540 of €500, €40 over" />
      <Meter kind="goal" label="Holiday fund" value={1200} max={2000} valueText="€1,200 of €2,000" />
    </div>
  );
}
