import { Split, SplitPane, Text } from "@handamade/psi-react";

export default function SplitBasic() {
  return (
    <div style={{ blockSize: 240 }}>
      <Split orientation="horizontal" label="Resize orders and detail" defaultSize={40}>
        <SplitPane label="Orders" minSize={20} collapsible>
          <Text>Orders</Text>
        </SplitPane>
        <SplitPane label="Detail" minSize={30}>
          <Text>Detail</Text>
        </SplitPane>
      </Split>
    </div>
  );
}
