import { Card, Grid, Stack, Tag, Text } from "@handamade/psi-react";

const steps = [
  { name: "Choose a seat", text: "The map shows what is free.", built: true },
  { name: "Pay", text: "By card or by invoice.", built: true },
  { name: "Check in", text: "Not designed yet.", built: false },
];

export default function GridList() {
  return (
    <Grid as="ol" minColumnWidth={196} aria-label="Steps of the journey">
      {steps.map((step) => (
        <li key={step.name}>
          <Card edge={step.built ? "solid" : "dashed"}>
            <Stack gap={8} align="start">
              <Text weight="medium">{step.name}</Text>
              <Text tone="secondary">{step.text}</Text>
              {!step.built && <Tag subtle>Planned</Tag>}
            </Stack>
          </Card>
        </li>
      ))}
    </Grid>
  );
}
