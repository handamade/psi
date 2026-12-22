import { StatusTag, Table, TableBody, TableCell, TableHead, TableHeaderCell, TableRow } from "@handamade/psi-react";

const checks = [
  { name: "Address", status: "success", result: "Passed" },
  { name: "Documents", status: "warning", result: "Expires in 5 days" },
  { name: "Bank account", status: "danger", result: "Does not match" },
] as const;

export default function StatusTagInTable() {
  return (
    <Table aria-label="Checks" size={32}>
      <TableHead>
        <TableRow>
          <TableHeaderCell>Check</TableHeaderCell>
          <TableHeaderCell>Result</TableHeaderCell>
        </TableRow>
      </TableHead>
      <TableBody>
        {checks.map((check) => (
          <TableRow key={check.name}>
            <TableCell>{check.name}</TableCell>
            <TableCell>
              <StatusTag status={check.status} size={20}>
                {check.result}
              </StatusTag>
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
