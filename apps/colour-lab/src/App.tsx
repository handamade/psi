import { PageHeading, Text } from "@handamade/psi-react";
import { useState } from "react";
import { useLabState } from "./state/useLabState.js";
import { CopyOut } from "./views/CopyOut.js";
import { PickPanel } from "./views/PickPanel.js";
import { SwatchLines } from "./views/SwatchLines.js";
import { TopBar } from "./views/TopBar.js";
import { Workbench } from "./views/Workbench.js";

export function App() {
  const { state, update, notice } = useLabState();
  const [selected, setSelected] = useState<string | null>(null);
  return (
    <main className="psi-container lab">
      <PageHeading>Colour lab</PageHeading>
      {notice && <Text className="lab-notice">{notice}</Text>}
      <TopBar state={state} update={update} />
      <div className="lab-main">
        <SwatchLines state={state} update={update} selected={selected} onSelect={setSelected} />
        <PickPanel state={state} update={update} selected={selected} onSelect={setSelected} />
      </div>
      <Workbench state={state} update={update} onSelect={setSelected} />
      <CopyOut state={state} />
    </main>
  );
}
