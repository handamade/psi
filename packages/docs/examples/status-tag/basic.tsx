import { Stack, StatusTag } from "@handamade/psi-react";

export default function StatusTagBasic() {
  return (
    <Stack direction="row" gap={8}>
      <StatusTag status="success">Passed</StatusTag>
      <StatusTag status="warning">Under watch</StatusTag>
      <StatusTag status="danger">Refused</StatusTag>
      <StatusTag status="neutral">Not checked</StatusTag>
      <StatusTag status="danger" subtle={false}>
        Blocked
      </StatusTag>
    </Stack>
  );
}
