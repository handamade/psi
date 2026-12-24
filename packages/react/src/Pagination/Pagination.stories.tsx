import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { Pagination } from "./Pagination.js";
import type { PaginationProps } from "./Pagination.js";

const meta: Meta<typeof Pagination> = { title: "Data/Pagination", component: Pagination };
export default meta;
type Story = StoryObj<typeof Pagination>;

export const SinglePage: Story = { args: { page: 1, pageCount: 1, onPageChange: () => {} } };
export const SevenPages: Story = { args: { page: 4, pageCount: 7, onPageChange: () => {} } };
export const HundredPages: Story = { args: { page: 50, pageCount: 100, onPageChange: () => {} } };

/** Every part (D200), and a page that takes a moment when `delay` is set. */
function Pager({ start = 3, delay = 0, ...props }: Partial<PaginationProps> & { start?: number; delay?: number }) {
  const [page, setPage] = useState(start);
  const [busy, setBusy] = useState(false);
  return (
    <Pagination
      page={page}
      pageCount={25}
      busy={busy}
      onPageChange={(next) => {
        if (!delay) return setPage(next);
        setBusy(true);
        setTimeout(() => {
          setPage(next);
          setBusy(false);
        }, delay);
      }}
      {...props}
    />
  );
}
const parts = { itemCount: 1234, pageSize: 50, firstAndLast: true, goToPage: true };

export const WithRange: Story = { render: () => <Pager itemCount={1234} pageSize={50} /> };
export const AllParts: Story = { render: () => <Pager {...parts} /> };
export const AllPartsSize40: Story = { render: () => <Pager {...parts} size={40} /> };
export const Loading: Story = { tags: ["no-vr"], render: () => <Pager {...parts} start={24} delay={800} /> };
