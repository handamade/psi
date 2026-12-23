import { useId } from "react";
import { Split, SplitPane, Text } from "@handamade/psi-react";

/** Each pane takes its name from the heading a reader sees. */
export default function SplitBasic() {
  const orders = useId();
  const detail = useId();
  return (
    <div style={{ blockSize: 240 }}>
      <Split orientation="horizontal" label="Resize orders and detail" defaultSize={40}>
        <SplitPane aria-labelledby={orders} minSize={20} collapsible>
          <Text as="h3" id={orders} weight="medium">Orders</Text>
        </SplitPane>
        <SplitPane aria-labelledby={detail} minSize={30}>
          <Text as="h3" id={detail} weight="medium">Detail</Text>
        </SplitPane>
      </Split>
    </div>
  );
}
