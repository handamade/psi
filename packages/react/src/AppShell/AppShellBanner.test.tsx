import { StrictMode, useState } from "react";
import { describe, it, expect } from "vitest";
import { hydrateRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { act, render, screen } from "@testing-library/react";
import { AppShell } from "./AppShell.js";
import { AppShellBanner } from "./AppShellBanner.js";

const main = () => screen.getByRole("main");
const wrapper = () => main().firstElementChild as HTMLElement;
/** What the slot shows, in order. */
const shown = () => [...wrapper().querySelectorAll("p")].map((p) => p.textContent);

function Page({ banner, title = "Orders" }: { banner?: React.ReactNode; title?: string }) {
  return (
    <section>
      <h1>{title}</h1>
      {banner !== undefined && <AppShellBanner>{banner}</AppShellBanner>}
    </section>
  );
}

describe("AppShellBanner (D185)", () => {
  it("shows its content in the shell's banner slot, before the page", () => {
    render(<AppShell><Page banner={<p>Stale</p>} /></AppShell>);
    expect(wrapper().className).toMatch(/banner/);
    expect(shown()).toEqual(["Stale"]);
    expect(screen.getByRole("heading").parentElement).not.toHaveTextContent("Stale");
  });

  it("is in the slot by the time the first commit is done, in StrictMode too", () => {
    // Everything happens in layout effects, so render() returning means painted.
    render(<StrictMode><AppShell><Page banner={<p>Stale</p>} /></AppShell></StrictMode>);
    expect(shown()).toEqual(["Stale"]);
    expect(main().querySelectorAll("p")).toHaveLength(1);
  });

  it("leaves with the page, wrapper included", () => {
    const { rerender } = render(<AppShell><Page banner={<p>Stale</p>} /></AppShell>);
    rerender(<AppShell><Page /></AppShell>);
    expect(wrapper().tagName).toBe("SECTION");
  });

  it("changes with the page", () => {
    const { rerender } = render(<AppShell><Page key="a" banner={<p>A</p>} /></AppShell>);
    rerender(<AppShell><Page key="b" banner={<p>B</p>} title="Users" /></AppShell>);
    expect(shown()).toEqual(["B"]);
  });

  it("leaves no wrapper for null, undefined, a boolean or an empty string", () => {
    for (const nothing of [null, undefined, false, true, ""]) {
      const { unmount } = render(
        <AppShell><AppShellBanner>{nothing}</AppShellBanner><h1>Orders</h1></AppShell>,
      );
      expect(wrapper().tagName).toBe("H1");
      unmount();
    }
  });

  it("comes and goes with its content", () => {
    const at = (stale: boolean) => <AppShell><Page banner={stale && <p>Stale</p>} /></AppShell>;
    const { rerender } = render(at(false));
    expect(wrapper().tagName).toBe("SECTION");
    rerender(at(true));
    expect(shown()).toEqual(["Stale"]);
    rerender(at(false));
    expect(wrapper().tagName).toBe("SECTION");
  });

  it("stacks after the banner prop, in the order the parts are in the page", () => {
    render(
      <AppShell banner={<p>App</p>}>
        <AppShellBanner><p>One</p></AppShellBanner>
        <Page banner={<p>Two</p>} />
      </AppShell>,
    );
    expect(shown()).toEqual(["App", "One", "Two"]);
  });

  it("keeps its state while the page renders again", () => {
    function Counter() {
      const [n, setN] = useState(0);
      return <button onClick={() => setN(n + 1)}>{n}</button>;
    }
    const { rerender } = render(<AppShell><Page banner={<Counter />} /></AppShell>);
    act(() => screen.getByRole("button").click());
    rerender(<AppShell banner={<p>App</p>}><Page banner={<Counter />} title="New" /></AppShell>);
    expect(screen.getByRole("button")).toHaveTextContent("1");
  });

  it("renders in place outside an AppShell", () => {
    render(<Page banner={<p>Stale</p>} />);
    expect(screen.getByText("Stale").parentElement!.tagName).toBe("SECTION");
  });

  it("renders in place on the server, and moves to the slot when React takes over", async () => {
    const app = <AppShell><AppShellBanner><p>Stale</p></AppShellBanner><h1>Orders</h1></AppShell>;
    const box = document.createElement("div");
    document.body.append(box);
    box.innerHTML = renderToString(app);
    expect(box.querySelector("main")!.firstElementChild!.className).toMatch(/bannerInPlace/);
    expect(box.querySelector("main")!.firstElementChild).toHaveTextContent("Stale");

    const errors: unknown[] = [];
    let root!: ReturnType<typeof hydrateRoot>;
    await act(async () => {
      root = hydrateRoot(box, app, { onRecoverableError: (e) => errors.push(e) });
    });
    expect(errors).toEqual([]);
    expect(box.querySelectorAll("p")).toHaveLength(1);
    expect(box.querySelector("main")!.firstElementChild!.className).not.toMatch(/bannerInPlace/);
    expect(box.querySelector("main")!.children).toHaveLength(2);
    await act(async () => root.unmount());
    box.remove();
  });

  it("renders nothing on the server for nothing", () => {
    expect(renderToString(<AppShell><AppShellBanner>{false}</AppShellBanner></AppShell>)).not.toMatch(/banner/i);
  });
});
