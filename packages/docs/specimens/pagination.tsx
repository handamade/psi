import { Pagination } from "@handamade/psi-react";
import { defineSpecimen, type Axes } from "../src/specimen";

type P = Axes<typeof Pagination, "page" | "size" | "itemCount" | "pageSize">;

export default defineSpecimen<P>({
  extras: { "first page": { page: 1 }, "size 40, with the range": { size: 40, itemCount: 580, pageSize: 50 } },
  render: (props) => <Pagination page={3} pageCount={12} onPageChange={() => {}} {...props} />,
});
