import { Fragment, useState } from "react";
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableGroupRow,
  TableHead,
  TableHeaderCell,
  TableRow,
  useFormat,
} from "@handamade/psi-react";

const regions = [
  {
    name: "Europe",
    accounts: [
      { name: "Aurora", owner: "Ana Ruiz", total: 1440 },
      { name: "Birch", owner: "Omar Said", total: 560 },
    ],
  },
  {
    name: "Asia",
    accounts: [
      { name: "Cedar", owner: "Wei Lin", total: 15240 },
      { name: "Dahlia", owner: "Ana Ruiz", total: 320 },
      { name: "Elm", owner: "Wei Lin", total: 2100 },
    ],
  },
];

export default function TableGroups() {
  const { format } = useFormat();
  const [open, setOpen] = useState<ReadonlySet<string>>(new Set(["Europe"]));

  function change(name: string, next: boolean) {
    const names = new Set(open);
    if (next) names.add(name);
    else names.delete(name);
    setOpen(names);
  }

  return (
    <Table>
      <TableCaption>Accounts by region</TableCaption>
      <TableHead>
        <TableRow>
          <TableHeaderCell>Account</TableHeaderCell>
          <TableHeaderCell>Owner</TableHeaderCell>
          <TableHeaderCell numeric>Total</TableHeaderCell>
        </TableRow>
      </TableHead>
      <TableBody>
        {regions.map(({ name, accounts }) => (
          <Fragment key={name}>
            <TableGroupRow
              label={name}
              count={accounts.length}
              countLabel={(count, text) => `${text} ${count === 1 ? "account" : "accounts"}`}
              open={open.has(name)}
              onOpenChange={(next) => change(name, next)}
            >
              <TableCell />
              <TableCell numeric>
                {format(
                  accounts.reduce((sum, account) => sum + account.total, 0),
                  { kind: "count" },
                )}
              </TableCell>
            </TableGroupRow>
            {open.has(name) &&
              accounts.map((account) => (
                <TableRow key={account.name} level={2}>
                  <TableCell rowHeader>{account.name}</TableCell>
                  <TableCell>{account.owner}</TableCell>
                  <TableCell numeric>{format(account.total, { kind: "count" })}</TableCell>
                </TableRow>
              ))}
          </Fragment>
        ))}
      </TableBody>
    </Table>
  );
}
