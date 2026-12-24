import { Breadcrumb, BreadcrumbItem } from "@handamade/psi-react";
import { defineSpecimen } from "../src/specimen";

export default defineSpecimen({
  render: () => (
    <Breadcrumb aria-label="Example">
      <BreadcrumbItem href="#">Home</BreadcrumbItem>
      <BreadcrumbItem href="#">Cards</BreadcrumbItem>
      <BreadcrumbItem current>Card 4021</BreadcrumbItem>
    </Breadcrumb>
  ),
});
