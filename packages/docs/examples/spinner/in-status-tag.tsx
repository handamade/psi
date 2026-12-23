import { Spinner, StatusTag } from "@handamade/psi-react";

export default function SpinnerInStatusTag() {
  return (
    <StatusTag status="neutral" glyph={false}>
      <Spinner size={12}>Reading</Spinner>
    </StatusTag>
  );
}
