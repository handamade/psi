import { Switch } from "@handamade/psi-react";
import { defineSpecimen, type Axes } from "../src/specimen";

type P = Axes<typeof Switch, "defaultChecked" | "disabled">;

export default defineSpecimen<P>({
  extras: { on: { defaultChecked: true }, disabled: { disabled: true } },
  render: (props) => <Switch {...props}>Weekly digest</Switch>,
});
