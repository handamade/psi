import { useState } from "react";
import { Card, CardAction, Grid, Text } from "@handamade/psi-react";

const plans = [
  { id: "basic", title: "Basic", text: "One person, 3 projects." },
  { id: "team", title: "Team", text: "Ten people, any number of projects." },
];

export default function CardChooseOne() {
  const [plan, setPlan] = useState("team");
  return (
    <Grid role="group" aria-label="Plan">
      {plans.map((p) => (
        <Card key={p.id} selected={p.id === plan}>
          <Text weight="medium">
            <CardAction onClick={() => setPlan(p.id)}>{p.title}</CardAction>
          </Text>
          <Text tone="secondary">{p.text}</Text>
        </Card>
      ))}
    </Grid>
  );
}
