import { RollingFigure, Text } from "@handamade/psi-react";
import { defineSpecimen } from "../src/specimen";

export default defineSpecimen({
  render: () => (
    <Text size={24} weight="medium">
      <RollingFigure value={98000} format={{ kind: "money", currency: "EUR" }} />
    </Text>
  ),
});
