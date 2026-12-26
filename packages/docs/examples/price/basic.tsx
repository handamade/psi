import { Price, Stack } from "@handamade/psi-react";

export default function PriceBasic() {
  return (
    <Stack direction="row" gap={24}>
      <Price value="1.08512" decimals={5} />
      <Price value="154.327" decimals={3} move="up" />
      <Price value="0.8461" decimals={4} move="down" />
      <Price value="1.35208" decimals={5} stale />
      <Price value={null} decimals={5} />
    </Stack>
  );
}
