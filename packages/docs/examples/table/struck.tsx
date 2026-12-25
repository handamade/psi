import {
  StatusTag,
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeaderCell,
  TableRow,
} from "@handamade/psi-react";

const steps = [
  { id: "1", name: "Select the application", state: "Passed", bytes: "1,204", current: true },
  { id: "2", name: "Read the card", state: "Passed", bytes: "980", current: false },
  { id: "3", name: "Write the record", state: "Passed", bytes: "412", current: true },
];

export default function TableStruck() {
  return (
    <Table>
      <TableCaption>Steps</TableCaption>
      <TableHead>
        <TableRow>
          <TableHeaderCell>Step</TableHeaderCell>
          <TableHeaderCell>Description</TableHeaderCell>
          <TableHeaderCell>State</TableHeaderCell>
          <TableHeaderCell numeric>Bytes</TableHeaderCell>
        </TableRow>
      </TableHead>
      <TableBody>
        {steps.map((step) => (
          <TableRow key={step.id}>
            <TableCell rowHeader>{step.id}</TableCell>
            <TableCell struck={!step.current}>{step.name}</TableCell>
            <TableCell struck={!step.current}>
              <StatusTag status="success">{step.state}</StatusTag>
            </TableCell>
            <TableCell struck={!step.current} numeric>
              {step.bytes}
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
