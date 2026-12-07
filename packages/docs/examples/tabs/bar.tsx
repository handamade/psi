import { useState } from "react";
import { Segment, SegmentedControl, TabPanel, Tabs, TabsBar, Text } from "@handamade/psi-react";

/** A chart's title beside its Chart/Table switch. */
export default function TabsBarExample() {
  const [view, setView] = useState("chart");
  return (
    <Tabs value={view} onValueChange={setView}>
      <TabsBar>
        <Text as="h3" size={14} weight="medium">Spending</Text>
        <SegmentedControl aria-label="Spending: view" size={24}>
          <Segment value="chart">Chart</Segment>
          <Segment value="table">Table</Segment>
        </SegmentedControl>
      </TabsBar>
      <TabPanel value="chart">The chart goes here.</TabPanel>
      <TabPanel value="table">The same numbers as a table.</TabPanel>
    </Tabs>
  );
}
