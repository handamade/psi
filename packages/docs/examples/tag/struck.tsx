import { Tag } from "@handamade/psi-react";

export default function TagStruck() {
  return (
    <div className="psi-gap-8" style={{ display: "flex", flexWrap: "wrap" }}>
      <Tag variant="success">Paid</Tag>
      <Tag variant="warning" subtle struck>
        Overdue
      </Tag>
    </div>
  );
}
