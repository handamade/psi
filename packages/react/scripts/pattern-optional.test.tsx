import { useEffect, type ReactNode, type Ref, type RefObject } from "react";
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { hasOptionalParts, renderPreset, renderPresetElement, validatePatterns } from "./patterns.js";
import type { ManifestComponent, Pattern, PatternNode } from "./patterns.js";

// D177: refs, optional nodes, `when`, and a string input as body text.

function Dialog({ initialFocus, footer, children }: { initialFocus?: RefObject<HTMLElement | null>; footer?: ReactNode; children?: ReactNode }) {
  useEffect(() => initialFocus?.current?.focus(), [initialFocus]);
  return <div role="dialog">{children}{footer}</div>;
}
function Button({ ref, children }: { ref?: Ref<HTMLButtonElement>; children?: ReactNode }) {
  return <button ref={ref}>{children}</button>;
}
function Note({ tone, children }: { tone?: string; children?: ReactNode }) {
  return <p data-tone={tone}>{children}</p>;
}
const registry = { Dialog, Button, Note };

const components: ManifestComponent[] = [
  {
    name: "Dialog",
    slots: [
      { name: "body", accepts: {}, cardinality: "0..*" },
      { name: "footer", accepts: { components: ["Button"] }, cardinality: "0..*" },
    ],
    props: [
      { name: "initialFocus", type: "RefObject<HTMLElement | null> | (() => HTMLElement | null)", required: false, default: null },
      { name: "open", type: "boolean", required: false, default: null },
    ],
  },
  { name: "Button", slots: [], props: [{ name: "ref", type: "Ref<HTMLButtonElement>", required: false, default: null }] },
  { name: "List", slots: [{ name: "body", accepts: {}, cardinality: "1..*" }], props: [] },
  { name: "Note", slots: [], props: [{ name: "tone", type: "string", required: false, default: null }] },
];

const base = (edit: (p: Pattern) => void = () => {}): Pattern => {
  const p: Pattern = {
    id: "ask-first", intent: "i", match: ["m"], parameters: [], gaps: [], requires: [],
    content: { body: "Gone for good.", refusal: "It is in use.", cancel: "Cancel" },
    inputs: [
      { key: "name", type: "string", story: "Report" },
      { key: "refused", type: "boolean", story: true },
      { key: "tone", type: "string", story: "loud" },
    ],
    refs: [{ key: "cancel", element: "HTMLButtonElement" }],
    compose: {
      component: "Dialog",
      props: { initialFocus: "{ref:cancel}" },
      slots: {
        body: [
          { component: "Note", optional: "When it can fail.", when: "refused", props: { tone: "{input:tone}" }, content: "refusal" },
          "{input:name}",
          "{content:body}",
        ],
        footer: [{ component: "Button", props: { ref: "{ref:cancel}" }, content: "cancel" }],
      },
    },
  };
  edit(p);
  return p;
};
const validate = (p: Pattern) => () => validatePatterns([p], components, {}, [], { Dialog: ["aria-label"] });
const note = (p: Pattern) => p.compose.slots!.body[0] as PatternNode;

describe("a pattern with refs and optional parts (D177)", () => {
  it("validates", () => {
    expect(validate(base())).not.toThrow();
    expect(hasOptionalParts(base())).toBe(true);
  });

  it("leaves optional nodes out of the preset, with the inputs only they use", () => {
    expect(renderPreset(base(), components)).toBe(`import { useRef } from "react";
import { Button, Dialog } from "@handamade/psi-react";

export function AskFirstPattern({ name }: {
  name: string;
}) {
  const cancel = useRef<HTMLButtonElement>(null);
  return (
    <Dialog
      footer={<Button ref={cancel}>Cancel</Button>}
      initialFocus={cancel}
    >
      {name}
      Gone for good.
    </Dialog>
  );
}
`);
  });

  it("includes them on request, each behind its `when` input", () => {
    const preset = renderPreset(base(), components, { withOptional: true })!;
    expect(preset).toContain("export function AskFirstPattern({ name, refused, tone }: {");
    expect(preset).toContain("      {refused && <Note tone={tone}>It is in use.</Note>}\n");
  });

  it("wraps a multi-line node in parentheses after its `when`", () => {
    const p = base((q) => { note(q).slots = { body: ["{content:refusal}", "{content:body}"] }; delete note(q).content; });
    expect(renderPreset(p, components, { withOptional: true })).toContain(`      {refused && (
        <Note
          tone={tone}
        >
          It is in use.
          Gone for good.
        </Note>
      )}
`);
  });

  it("mounts both versions, and wires the ref", () => {
    const first = render(renderPresetElement(base(), components, registry)!);
    expect(screen.queryByText("It is in use.")).toBeNull();
    expect(screen.getByRole("dialog").textContent).toBe("ReportGone for good.Cancel");
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Cancel" }));
    first.unmount();
    render(renderPresetElement(base(), components, registry, { withOptional: true })!);
    expect(screen.getByText("It is in use.").dataset.tone).toBe("loud");
  });

  it("does not mount a node whose `when` input is false", () => {
    const p = base((q) => { q.inputs![1].story = false; });
    render(renderPresetElement(p, components, registry, { withOptional: true })!);
    expect(screen.queryByText("It is in use.")).toBeNull();
  });
});

describe("a pattern with a generated id (D177)", () => {
  const withId = (edit: (p: Pattern) => void = () => {}) =>
    base((p) => {
      p.ids = [{ key: "bodyId" }];
      p.compose.props!["aria-describedby"] = "{id:bodyId}";
      p.compose.slots!.body[2] = { component: "Note", props: { id: "{id:bodyId}" }, content: "body" };
      edit(p);
    });
  const validateId = (p: Pattern) => () =>
    validatePatterns([p], components, {}, [], { Dialog: ["aria-label"], Note: ["id", "title"] });

  it("declares it with useId and binds both ends", () => {
    expect(validateId(withId())).not.toThrow();
    const preset = renderPreset(withId(), components)!;
    expect(preset).toContain('import { useId, useRef } from "react";');
    expect(preset).toContain("  const bodyId = useId();\n");
    expect(preset).toContain("aria-describedby={bodyId}");
    expect(preset).toContain("<Note id={bodyId}>Gone for good.</Note>");
  });

  it("gives two mounted copies different ids", () => {
    const Box = ({ children, ...rest }: { children?: ReactNode; "aria-describedby"?: string }) => (
      <div role="dialog" aria-describedby={rest["aria-describedby"]}>{children}</div>
    );
    const P = ({ id, children }: { id?: string; children?: ReactNode }) => <p id={id}>{children}</p>;
    const copy = () => renderPresetElement(withId(), components, { Dialog: Box, Button, Note: P })!;
    render(<><div>{copy()}</div><div>{copy()}</div></>);
    const [a, b] = screen.getAllByRole("dialog");
    expect(a).toHaveAccessibleDescription("Gone for good.");
    expect(b).toHaveAccessibleDescription("Gone for good.");
    expect(a.getAttribute("aria-describedby")).not.toBe(b.getAttribute("aria-describedby"));
  });

  it.each<[string, (p: Pattern) => void, RegExp]>([
    ["an undeclared id", (p) => { p.ids = []; }, /id "bodyId" referenced but not declared/],
    ["an id nothing reads", (p) => { delete p.compose.props!["aria-describedby"]; }, /id "bodyId" must be the id of exactly one node/],
    ["an id no node has", (p) => { p.compose.slots!.body[2] = "{content:body}"; }, /id "bodyId" must be the id of exactly one node/],
    ["an id on another prop", (p) => { (p.compose.slots!.body[2] as PatternNode).props!.title = "{id:bodyId}"; }, /on prop "title", which names no element/],
    ["an id key a ref already has", (p) => { p.ids!.push({ key: "cancel" }); }, /key "cancel" declared twice/],
  ])("rejects %s", (_what, edit, message) => {
    expect(validateId(withId(edit))).toThrow(message);
  });
});

describe("validatePatterns rejects a misused ref, optional or when (D177)", () => {
  it.each<[string, (p: Pattern) => void, RegExp]>([
    ["an undeclared ref", (p) => { p.compose.props!.initialFocus = "{ref:other}"; }, /ref "other" referenced but not declared/],
    ["a ref nothing reads", (p) => { delete p.compose.props!.initialFocus; }, /ref "cancel" must be the ref of exactly one node/],
    ["a ref nothing sets", (p) => { (p.compose.slots!.footer[0] as PatternNode).props = {}; }, /ref "cancel" must be the ref of exactly one node/],
    ["a ref on a prop that takes none", (p) => { p.compose.props!.open = "{ref:cancel}"; }, /on prop "open", which takes no ref/],
    ["a ref on a prop the manifest does not type", (p) => { p.compose.props!["aria-label"] = "{ref:cancel}"; }, /on prop "aria-label", which takes no ref/],
    [
      "a ref set only by an optional node",
      (p) => { (p.compose.slots!.footer[0] as PatternNode).props = {}; note(p).component = "Button"; note(p).props = { ref: "{ref:cancel}" }; p.inputs!.pop(); },
      /without its optional parts, .*ref "cancel" must be the ref of exactly one node/,
    ],
    [
      "a required slot only optional nodes fill",
      (p) => { p.compose.slots!.body.push({ component: "List", slots: { body: [{ component: "Note", optional: "Sometimes.", content: "body" }] } }); },
      /without its optional parts, .*slot "body" requires cardinality 1\.\.\*/,
    ],
    ["a ref that is no DOM type", (p) => { p.refs![0].element = "Button"; }, /"Button" is not a DOM element type/],
    ["a ref key an input already has", (p) => { p.refs![0].key = "name"; }, /key "name" declared twice/],
    ["an empty `optional`", (p) => { note(p).optional = " "; }, /"optional" must say when to add the node/],
    ["a `when` that is not boolean", (p) => { note(p).when = "tone"; }, /"when" must name a declared boolean input, not "tone"/],
    ["`optional` outside a body slot", (p) => { (p.compose.slots!.footer[0] as PatternNode).optional = "Sometimes."; }, /work only on a node in a body slot/],
    ["a body input that is not a string", (p) => { p.compose.slots!.body[1] = "{input:refused}"; }, /in a body slot needs a string input/],
    ["an input as text outside a body slot", (p) => { p.compose.slots!.footer.push("{input:name}"); }, /used outside a prop position/],
  ])("%s", (_what, edit, message) => {
    expect(validate(base(edit))).toThrow(message);
  });
});
