import { Breadcrumb, BreadcrumbItem } from "@handamade/psi-react";

export default function BreadcrumbBasic() {
  return (
    <Breadcrumb>
      <BreadcrumbItem href="#home">Home</BreadcrumbItem>
      <BreadcrumbItem href="#cards">Cards</BreadcrumbItem>
      <BreadcrumbItem href="#blocked">Blocked</BreadcrumbItem>
      <BreadcrumbItem current>Card 4021</BreadcrumbItem>
    </Breadcrumb>
  );
}
