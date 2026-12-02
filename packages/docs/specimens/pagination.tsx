import { Pagination } from "@handamade/psi-react";
import { defineSpecimen, type Axes } from "../src/specimen";

type P = Axes<typeof Pagination, "page">;

export default defineSpecimen<P>({
  extras: { "first page": { page: 1 } },
  render: (props) => <Pagination page={3} pageCount={12} onPageChange={() => {}} {...props} />,
});
