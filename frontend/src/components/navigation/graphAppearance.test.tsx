import { describe, expect, it } from "vitest";
import { graphAppearance, transitionId } from "./graphAppearance";

const pages = [
  { id: "/from", count: 10 },
  { id: "/to", count: 8 },
  { id: "/other", count: 3 },
];
const transitions = [
  { source: "/from", target: "/to", count: 4 },
  { source: "/to", target: "/from", count: 2 },
  { source: "/from", target: "/from", count: 1 },
  { source: "/other", target: "/to", count: 1 },
];
const positions = pages.map(({ id }, index) => ({
  id,
  data: {},
  position: { x: index * 100, y: 0 },
}));

describe("navigation connection focus", () => {
  it("highlights only the chosen directed edge and both endpoints", () => {
    const graph = graphAppearance(pages, transitions, positions, {
      kind: "edge",
      id: transitionId(0),
    });
    expect(
      graph.edges.filter((edge) => edge.selected).map((edge) => edge.id),
    ).toEqual([transitionId(0)]);
    expect(
      graph.nodes.filter((node) => node.selected).map((node) => node.id),
    ).toEqual(["/from", "/to"]);
    expect(graph.nodes[2].className).toContain("is-muted");
    expect(graph.edges[1].className).toContain("is-muted");
    expect(graph.edges[0].markerEnd).toMatchObject({
      color: "var(--graph-focus)",
    });
    expect(graph.edges[0].label).toBe("4 transitions");
    expect(graph.nodes[0].ariaLabel).toContain("From: /from");
    expect(graph.nodes[1].ariaLabel).toContain("To: /to");
  });
  it("supports a repeated-visit edge with one highlighted page", () => {
    const graph = graphAppearance(pages, transitions, positions, {
      kind: "edge",
      id: transitionId(2),
    });
    expect(graph.nodes.filter((node) => node.selected)).toHaveLength(1);
    expect(graph.nodes[0].ariaLabel).toContain("Repeated visit");
  });
  it("highlights incoming and outgoing transitions for a selected node", () => {
    const graph = graphAppearance(pages, transitions, positions, {
      kind: "node",
      id: "/from",
    });
    expect(graph.edges.filter((edge) => edge.selected)).toHaveLength(3);
    expect(graph.edges[3].selected).toBe(false);
  });
  it("clears focus without changing counts, directions or dragged positions", () => {
    const before = JSON.stringify({ pages, transitions, positions });
    graphAppearance(pages, transitions, positions, {
      kind: "edge",
      id: transitionId(0),
    });
    const graph = graphAppearance(pages, transitions, positions, null);
    expect(
      graph.nodes.every(
        (node) => !node.selected && !node.className?.includes("is-muted"),
      ),
    ).toBe(true);
    expect(
      graph.edges.map((edge) => [edge.source, edge.target, edge.label]),
    ).toEqual(
      transitions.map((edge) => [edge.source, edge.target, String(edge.count)]),
    );
    expect(graph.nodes.map((node) => node.position)).toEqual(
      positions.map((node) => node.position),
    );
    expect(JSON.stringify({ pages, transitions, positions })).toBe(before);
  });
});
