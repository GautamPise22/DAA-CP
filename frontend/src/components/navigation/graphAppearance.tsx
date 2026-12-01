import { MarkerType, type Edge, type Node } from "@xyflow/react";

export type GraphPage = { id: string; count: number };
export type GraphTransition = { source: string; target: string; count: number };
export type GraphSelection = { kind: "edge" | "node"; id: string } | null;
export const transitionId = (index: number) => "transition-" + index;

/** Keep graph focus purely visual: counts and directed transitions stay intact. */
export function graphAppearance(
  pages: GraphPage[],
  transitions: GraphTransition[],
  positions: Node[],
  selection: GraphSelection,
): { nodes: Node[]; edges: Edge[] } {
  const edge =
    selection?.kind === "edge"
      ? transitions.find((_, index) => transitionId(index) === selection.id)
      : undefined;
  const endpoints = new Set(
    edge
      ? [edge.source, edge.target]
      : selection?.kind === "node"
        ? [selection.id]
        : [],
  );
  const focused = endpoints.size > 0;
  const counts = new Map(pages.map((page) => [page.id, page.count]));
  return {
    nodes: positions.map((node) => {
      const highlighted = endpoints.has(node.id);
      const role = edge
        ? edge.source === edge.target
          ? "Repeated visit"
          : node.id === edge.source
            ? "From"
            : "To"
        : "Selected page";
      return {
        ...node,
        selected: highlighted,
        className:
          "navigation-page" +
          (highlighted ? " is-focused" : focused ? " is-muted" : ""),
        zIndex: highlighted ? 20 : 0,
        ariaLabel: `${highlighted ? role + ": " : ""}${node.id}, ${counts.get(node.id)} visits`,
        data: {
          label: (
            <>
              {highlighted && <span className="graph-node-role">{role}</span>}
              <strong className="graph-page-name">{node.id}</strong>
              <span className="graph-page-count">
                {counts.get(node.id)?.toLocaleString()} visits
              </span>
            </>
          ),
        },
        style: { width: highlighted ? 260 : 210 },
      };
    }),
    edges: transitions.map((transition, index) => {
      const id = transitionId(index);
      const highlighted =
        selection?.kind === "edge"
          ? selection.id === id
          : selection?.kind === "node" &&
            (transition.source === selection.id ||
              transition.target === selection.id);
      const color = highlighted ? "var(--graph-focus)" : "#4383ed";
      return {
        id,
        source: transition.source,
        target: transition.target,
        selected: !!highlighted,
        label: highlighted
          ? `${transition.count.toLocaleString()} ${transition.count === 1 ? "transition" : "transitions"}`
          : String(transition.count),
        ariaLabel: `${transition.source} to ${transition.target}: ${transition.count} ${transition.count === 1 ? "transition" : "transitions"}`,
        interactionWidth: 28,
        zIndex: highlighted ? 15 : 0,
        className:
          "navigation-transition" +
          (highlighted ? " is-focused" : focused ? " is-muted" : ""),
        markerEnd: {
          type: MarkerType.ArrowClosed,
          color,
          width: highlighted ? 24 : 18,
          height: highlighted ? 24 : 18,
        },
        style: {
          stroke: color,
          strokeWidth: highlighted
            ? 4
            : Math.min(4, 1 + Math.log10(Math.max(1, transition.count))),
        },
        labelStyle: {
          fill: highlighted ? "var(--graph-focus-text)" : "var(--text)",
          fontWeight: highlighted ? 700 : 400,
          fontSize: highlighted ? 14 : 12,
        },
        labelBgStyle: {
          fill: highlighted ? "var(--graph-focus-bg)" : "var(--surface)",
          fillOpacity: 1,
        },
        labelBgPadding: [8, 5] as [number, number],
        labelBgBorderRadius: 6,
      };
    }),
  };
}
