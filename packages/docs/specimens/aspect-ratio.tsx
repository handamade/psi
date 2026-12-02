import { AspectRatio, Skeleton } from "@handamade/psi-react";
import { defineSpecimen } from "../src/specimen";

export default defineSpecimen({
  render: () => (
    <div style={{ inlineSize: 160 }}>
      <AspectRatio ratio={16 / 9}>
        <Skeleton variant="block" />
      </AspectRatio>
    </div>
  ),
});
