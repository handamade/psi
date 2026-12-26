import { Button, Price, Stack } from "@handamade/psi-react";

export default function ButtonWithCaption() {
  return (
    <Stack direction="row" gap={8} align="start">
      <Button variant="sell" caption="Sell EUR">
        <Price value="1.08512" decimals={5} />
      </Button>
      <Button variant="buy" caption="Buy EUR">
        <Price value="1.08523" decimals={5} />
      </Button>
      <Button caption="From">Berlin</Button>
    </Stack>
  );
}
