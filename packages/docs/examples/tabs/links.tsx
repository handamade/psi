import { useState } from "react";
import { Count, Tab, TabList, TabPanel, Tabs } from "@handamade/psi-react";

export default function TabsLinks() {
  // In an app, the address: onValueChange goes to it, and the page reads it.
  const [value, setValue] = useState("all");
  return (
    <Tabs value={value} onValueChange={setValue}>
      <TabList aria-label="Cards">
        <Tab value="all" href="#all">
          All
        </Tab>
        <Tab value="blocked" href="#blocked" count={<Count value={4} />}>
          Blocked
        </Tab>
      </TabList>
      <TabPanel value="all">Every card.</TabPanel>
      <TabPanel value="blocked" lazy>
        The four blocked cards. This panel renders on its first visit.
      </TabPanel>
    </Tabs>
  );
}
