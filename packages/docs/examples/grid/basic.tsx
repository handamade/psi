import { Card, Grid, Stack, Text } from "@handamade/psi-react";

const tiles = [
  ["Open invoices", "38"],
  ["Overdue", "4"],
  ["Paid this month", "1,204"],
  ["Average days to pay", "11"],
];

export default function GridBasic() {
  return (
    <Grid minColumnWidth={160}>
      {tiles.map(([label, figure]) => (
        <Card key={label}>
          <Stack gap={4}>
            <Text tone="secondary">{label}</Text>
            <Text size={24} weight="medium" className="psi-tabular">
              {figure}
            </Text>
          </Stack>
        </Card>
      ))}
    </Grid>
  );
}
