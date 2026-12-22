import { useState } from "react";
import { Button, PsiProvider, Stack, Text, useAnnouncer } from "@handamade/psi-react";

function MovablePair() {
  const { announce } = useAnnouncer();
  const [column, setColumn] = useState(1);
  const move = () => {
    const next = (column % 4) + 1;
    setColumn(next);
    announce(`Pair moved to column ${next} of 4`);
  };
  return (
    <Stack gap={8} align="start">
      <Text>The pair is in column {column} of 4.</Text>
      <Button onClick={move}>Move the pair</Button>
    </Stack>
  );
}

export default function PsiProviderBasic() {
  return (
    <PsiProvider>
      <MovablePair />
    </PsiProvider>
  );
}
