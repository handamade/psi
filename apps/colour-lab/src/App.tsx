import { PageHeading, Text } from "@handamade/psi-react";
import { useLabState } from "./state/useLabState.js";
import { TopBar } from "./views/TopBar.js";

export function App() {
  const { state, update, notice } = useLabState();
  return (
    <main className="psi-container lab">
      <PageHeading>Colour lab</PageHeading>
      {notice && <Text className="lab-notice">{notice}</Text>}
      <TopBar state={state} update={update} />
    </main>
  );
}
