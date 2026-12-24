import { Fragment, isValidElement, useEffect, useRef } from "react";
import type { AnchorHTMLAttributes, MouseEventHandler, ReactElement, ReactNode, Ref, RefObject } from "react";

type LinkClass = string | ((state: never) => string | undefined) | undefined;

/** A router's own link, or an `<a>`: what Psi clones to add a role to it. */
export type LinkElement = ReactElement<
  Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "children" | "className"> & {
    to?: unknown;
    children?: ReactNode | ((state: never) => ReactNode);
    className?: LinkClass;
    onClick?: MouseEventHandler<HTMLAnchorElement>;
    ref?: Ref<HTMLAnchorElement>;
  }
>;

/** The router's link in a part that may also hold plain content (D204):
 * `NavItem`'s rule (D93), one element and not a fragment, for an element with
 * an `href` or a `to`. With `any`, for a part where a single element can be
 * nothing else, whatever its props. */
export function linkChild(children: ReactNode, any = false): LinkElement | null {
  if (!isValidElement<{ href?: unknown; to?: unknown }>(children) || children.type === Fragment) return null;
  return any || children.props.href !== undefined || children.props.to !== undefined ? (children as LinkElement) : null;
}

/** The link's own text. A link whose children are a function of its state is
 * asked as one that is not current. */
export function linkLabel({ props: { children } }: LinkElement): ReactNode {
  return typeof children === "function"
    ? children({ isActive: false, isPending: false, isTransitioning: false } as never)
    : children;
}

/** The link's children with something added to them, such as a count: a
 * function of the link's state stays one. */
export function fillLink({ props: { children } }: LinkElement, fill: (label: ReactNode) => ReactNode) {
  return typeof children === "function" ? (state: never) => fill(children(state)) : fill(children);
}

const join = (...names: (string | undefined)[]) => names.filter(Boolean).join(" ");

/** Psi's class and the link's own, which a router may take as a function. */
export function joinClass(own: LinkClass, cls: string): LinkClass {
  return typeof own === "function" ? (state: never) => join(cls, own(state)) : join(cls, own);
}

/** A press with which the browser opens a link in another tab or window, or
 * saves it: nothing changes on this page. */
export const opensElsewhere = (press: { button: number; metaKey: boolean; ctrlKey: boolean; shiftKey: boolean; altKey: boolean }) =>
  press.button !== 0 || press.metaKey || press.ctrlKey || press.shiftKey || press.altKey;

/** A link that Psi did not see, because it has neither `href` nor `to`, ends up
 * inside the part's button, where it is not a link to anyone. `ref` is what the
 * part renders when it has no link: a button, or a Breadcrumb's text. */
export function useNestedLinkWarning(ref: RefObject<HTMLElement | null>, component: string) {
  const warned = useRef(false);
  useEffect(() => {
    if (process.env.NODE_ENV === "production" || warned.current) return;
    if (!ref.current || ref.current.tagName === "A" || !ref.current.querySelector("a")) return;
    warned.current = true;
    console.warn(
      `Psi ${component}: its child renders a link that Psi cannot see, so it is treated as text. Pass \`href\`, or your router's link as the only child, with its \`href\` or \`to\` on it.`,
    );
  });
}
