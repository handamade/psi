import { StatusTag } from "@handamade/psi-react";

export default function StatusTagBasic() {
  return (
    <div className="psi-gap-8" style={{ display: "flex", flexWrap: "wrap" }}>
      <StatusTag status="success">Passed</StatusTag>
      <StatusTag status="warning">Under watch</StatusTag>
      <StatusTag status="danger">Refused</StatusTag>
      <StatusTag status="neutral">Not checked</StatusTag>
      <StatusTag status="danger" subtle={false}>
        Blocked
      </StatusTag>
    </div>
  );
}
