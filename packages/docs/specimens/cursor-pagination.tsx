import { CursorPagination } from "@handamade/psi-react";
import { defineSpecimen, type Axes } from "../src/specimen";

type P = Axes<typeof CursorPagination, "size" | "hasPrevious">;
const none = () => {};

export default defineSpecimen<P>({
  columns: "size",
  extras: { "first page": { hasPrevious: false } },
  render: (props) => <CursorPagination hasPrevious hasNext onPrevious={none} onNext={none} {...props} />,
});
