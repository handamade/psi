import { useState } from "react";
import { Button, Card, Grid, Stack, Text, useGridKeys } from "@handamade/psi-react";

const rooms = ["Aurora", "Birch", "Cedar", "Dahlia", "Elm", "Fern"];

export default function GridArrowKeys() {
  const keys = useGridKeys();
  const [booked, setBooked] = useState("");
  return (
    <Stack gap={12}>
      <Grid {...keys} role="group" aria-label="Rooms" minColumnWidth={160}>
        {rooms.map((room) => (
          <Card key={room}>
            <Stack gap={8}>
              <Text weight="medium">{room}</Text>
              <Stack direction="row" gap={8}>
                <Button size={32} variant="neutral" aria-label={`Book ${room} for the morning`} onClick={() => setBooked(`${room}, morning`)}>
                  Morning
                </Button>
                <Button size={32} variant="neutral" aria-label={`Book ${room} for the afternoon`} onClick={() => setBooked(`${room}, afternoon`)}>
                  Afternoon
                </Button>
              </Stack>
            </Stack>
          </Card>
        ))}
      </Grid>
      <Text role="status">{booked && `Booked: ${booked}`}</Text>
    </Stack>
  );
}
