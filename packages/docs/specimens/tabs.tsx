import { Tab, TabList, TabPanel, Tabs } from "@handamade/psi-react";
import { defineSpecimen, type Axes } from "../src/specimen";

type P = Axes<typeof Tabs, "orientation">;

export default defineSpecimen<P>({
  rows: "orientation",
  render: (props) => (
    <Tabs value="overview" onValueChange={() => {}} {...props}>
      <TabList aria-label="Account">
        <Tab value="overview">Overview</Tab>
        <Tab value="billing">Billing</Tab>
        <Tab value="audit" disabled>Audit</Tab>
      </TabList>
      <TabPanel value="overview">Your plan and members.</TabPanel>
    </Tabs>
  ),
});
