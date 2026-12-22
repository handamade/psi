import { DescriptionItem, DescriptionList } from "@handamade/psi-react";

export default function DescriptionListStruck() {
  return (
    <DescriptionList>
      <DescriptionItem term="Previous address" struck>
        12 Old Street, Leeds
      </DescriptionItem>
      <DescriptionItem term="Address">4 New Road, York</DescriptionItem>
    </DescriptionList>
  );
}
