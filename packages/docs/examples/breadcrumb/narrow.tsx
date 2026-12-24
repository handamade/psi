import { Breadcrumb, BreadcrumbItem } from "@handamade/psi-react";

export default function BreadcrumbNarrow() {
  return (
    <div style={{ maxInlineSize: 260 }}>
      <Breadcrumb aria-label="Breadcrumb in a narrow place">
        <BreadcrumbItem href="#home">Home</BreadcrumbItem>
        <BreadcrumbItem href="#cards">Cards</BreadcrumbItem>
        <BreadcrumbItem>Germany</BreadcrumbItem>
        <BreadcrumbItem href="#blocked">Blocked</BreadcrumbItem>
        <BreadcrumbItem current>Card 4021</BreadcrumbItem>
      </Breadcrumb>
    </div>
  );
}
