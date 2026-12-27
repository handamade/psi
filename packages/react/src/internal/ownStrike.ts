import { Fragment, isValidElement } from "react";
import type { CSSProperties, ReactNode } from "react";
import { Count } from "../Count/Count.js";
import { StatusTag } from "../StatusTag/StatusTag.js";
import { Tag } from "../Tag/Tag.js";

/** These draw a line of their own inside `.psi-struck`, each in its own stylesheet. */
const OWN = new Set<unknown>([Tag, StatusTag, Count]);

const EMPTY = 0;
const PARTS = 1;
const OTHER = 2;

function read(node: ReactNode): number {
  if (node == null || typeof node === "boolean") return EMPTY;
  if (typeof node === "string") return node.trim() === "" ? EMPTY : OTHER;
  if (Array.isArray(node)) return node.reduce<number>((most, child) => Math.max(most, read(child)), EMPTY);
  if (!isValidElement<{ children?: ReactNode }>(node)) return OTHER;
  return node.type === Fragment ? read(node.props.children) : OWN.has(node.type) ? PARTS : OTHER;
}

/** D227: whether all that shows in a struck box is `Tag`s, `StatusTag`s and
 * `Count`s. The line of the box itself then only crosses the spaces between
 * them. An app's own component may render anything, a wrapped `Tag` included, so
 * it is not one of them, and the box keeps its line. */
const drawsOwnStrike = (children: ReactNode): boolean => read(children) === PARTS;

/** A struck box's `style`, without the box's line where only its parts need one.
 * A `style`, because `.psi-struck` is a utility and wins over every rule of a
 * component's stylesheet. A decoration of the app's own stays as it is. */
export function struckStyle(children: ReactNode, style?: CSSProperties): CSSProperties | undefined {
  if (style?.textDecoration !== undefined || style?.textDecorationLine !== undefined) return style;
  return drawsOwnStrike(children) ? { ...style, textDecorationLine: "none" } : style;
}
