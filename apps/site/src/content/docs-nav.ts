import { GUIDE_LABELS, GUIDE_ORDER, componentPages, tokenPages } from "@handamade/psi-docs";

export { GUIDE_ORDER };

export interface NavLink {
  label: string;
  href: string;
}
export interface NavSection {
  label: string;
  links: NavLink[];
}

export const docsNav: NavSection[] = [
  {
    label: "Get started",
    links: [
      { label: "Overview", href: "/docs/" },
      { label: "Explore", href: "/docs/explore/" },
      { label: "Icons", href: "/docs/icons/" },
      { label: "Color map", href: "/docs/color-map/" },
      ...GUIDE_ORDER.map((id) => ({ label: GUIDE_LABELS[id], href: `/docs/get-started/${id}/` })),
      { label: "Changelog", href: "/docs/changelog/" },
    ],
  },
  {
    label: "Components",
    links: componentPages.filter((p) => !p.package).map((p) => ({ label: p.title, href: `/docs/components/${p.slug}/` })),
  },
  // D166: @handamade/psi-charts' pages, beside the components they build on.
  {
    label: "Charts",
    links: componentPages
      .filter((p) => p.package === "@handamade/psi-charts")
      .map((p) => ({ label: p.title, href: `/docs/components/${p.slug}/` })),
  },
  {
    label: "Tokens",
    links: tokenPages.map((p) => ({ label: p.title, href: `/docs/tokens/${p.slug}/` })),
  },
];
