import { Button, Card, CardAction, Grid, Text } from "@handamade/psi-react";

const reports = [
  { id: "sales", title: "Sales", text: "Orders and refunds, by month." },
  { id: "stock", title: "Stock", text: "What is running low." },
];

export default function CardWholeCard() {
  return (
    <Grid as="ul" aria-label="Reports">
      {reports.map((report) => (
        <li key={report.id}>
          <Card>
            <Text as="h3" weight="medium">
              <CardAction href={`#${report.id}`}>{report.title}</CardAction>
            </Text>
            <Text tone="secondary">{report.text}</Text>
            <div>
              <Button aria-label={`Download ${report.title}`}>Download</Button>
            </div>
          </Card>
        </li>
      ))}
    </Grid>
  );
}
