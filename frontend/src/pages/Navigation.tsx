import { useRef, useState } from "react";
import {
  ReactFlow,
  Background,
  Controls,
  useNodesState,
  type ReactFlowInstance,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { useData } from "../hooks/useData";
import { ErrorBox, Loading, Panel, Table } from "../components/Common";
import { NumberField } from "../components/Controls";
import {
  graphAppearance,
  transitionId,
  type GraphPage,
  type GraphTransition,
  type GraphSelection,
} from "../components/navigation/graphAppearance";

type NavigationData = {
  nodes: GraphPage[];
  edges: GraphTransition[];
  sequences: Record<string, unknown>[];
};

function NavigationResults({ data }: { data: NavigationData }) {
  const [selection, setSelection] = useState<GraphSelection>(null);
  const flow = useRef<ReactFlowInstance | null>(null);
  const [positions, , onNodesChange] = useNodesState(
    data.nodes.map((page, index) => ({
      id: page.id,
      data: {},
      position: {
        x: 550 + Math.cos((index / data.nodes.length) * 2 * Math.PI) * 540,
        y: 450 + Math.sin((index / data.nodes.length) * 2 * Math.PI) * 400,
      },
    })),
  );
  const graph = graphAppearance(data.nodes, data.edges, positions, selection);
  const selectedEdge =
    selection?.kind === "edge"
      ? data.edges.find((_, index) => transitionId(index) === selection.id)
      : undefined;
  const selectedNode = selection?.kind === "node" ? selection.id : "";
  const duration = () =>
    window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 280;
  function clearSelection() {
    setSelection(null);
    void flow.current?.fitView({ padding: 0.15, duration: duration() });
  }
  function selectEdge(id: string) {
    setSelection({ kind: "edge", id });
    const edge = data.edges.find((_, index) => transitionId(index) === id);
    if (edge)
      void flow.current?.fitView({
        nodes: [{ id: edge.source }, { id: edge.target }],
        padding: 0.5,
        maxZoom: 1.15,
        duration: duration(),
      });
  }
  return (
    <>
      <Panel
        title="Observed navigation"
        subtitle="Select a connection to follow its path"
      >
        <div className="graph-focus-toolbar">
          <span>
            <i aria-hidden="true" /> Orange highlights the selected connection
            and its pages
          </span>
          <button disabled={!selection} onClick={clearSelection}>
            Clear selection
          </button>
        </div>
        {selectedEdge && (
          <div
            className="graph-selection-details"
            role="status"
            aria-live="polite"
          >
            <div>
              <span>From page</span>
              <strong>{selectedEdge.source}</strong>
            </div>
            <div>
              <span>To page</span>
              <strong>{selectedEdge.target}</strong>
            </div>
            <div className="graph-transition-count">
              <span>Observed transitions</span>
              <strong>{selectedEdge.count.toLocaleString()}</strong>
            </div>
          </div>
        )}
        <div
          className="graph"
          onKeyDown={(event) => {
            if (event.key === "Escape") clearSelection();
          }}
        >
          <ReactFlow
            nodes={graph.nodes}
            edges={graph.edges}
            onNodesChange={onNodesChange}
            onInit={(instance) => {
              flow.current = instance;
            }}
            onNodeClick={(_, node) =>
              setSelection({ kind: "node", id: node.id })
            }
            onEdgeClick={(_, edge) => selectEdge(edge.id)}
            onPaneClick={clearSelection}
            onKeyDown={(event) => {
              if (event.key !== "Enter" && event.key !== " ") return;
              const target = (event.target as HTMLElement).closest(
                ".react-flow__edge, .react-flow__node",
              );
              const id = target?.getAttribute("data-id");
              if (!id) return;
              event.preventDefault();
              if (target?.classList.contains("react-flow__edge"))
                selectEdge(id);
              else setSelection({ kind: "node", id });
            }}
            nodesConnectable={false}
            edgesReconnectable={false}
            deleteKeyCode={null}
            fitView
            fitViewOptions={{ padding: 0.15 }}
            minZoom={0.2}
            maxZoom={2}
            elevateEdgesOnSelect={false}
          >
            <Background />
            <Controls showInteractive={false} />
          </ReactFlow>
        </div>
        <p className="note graph-help">
          Drag pages to rearrange · Scroll to zoom · Click the background or
          press Escape to clear selection. Highlight colours show selection, not
          HTTP errors.
        </p>
      </Panel>
      <Panel
        title={
          selectedEdge
            ? "Selected connection"
            : selectedNode
              ? "Transitions involving " + selectedNode
              : "Most common transitions"
        }
      >
        <Table
          rows={
            selectedEdge
              ? [selectedEdge]
              : data.edges.filter(
                  (edge) =>
                    !selectedNode ||
                    edge.source === selectedNode ||
                    edge.target === selectedNode,
                )
          }
        />
      </Panel>
      <Panel title="Frequent ordered sequences · length 3">
        <Table rows={data.sequences} />
      </Panel>
    </>
  );
}

export default function Navigation({ dataset }: { dataset: string }) {
  const [limit, setLimit] = useState(15);
  const { data, error, loading } = useData(
    `/navigation/graph?dataset=${dataset}&limit=${limit}`,
  );
  return (
    <>
      <div className="controls">
        <NumberField
          label="Maximum graph nodes"
          value={limit}
          min={2}
          max={40}
          onChange={setLimit}
        />
        <p className="note">
          Edges count consecutive visits, including repeat visits. Select an
          edge to highlight its source and destination, or select a page to
          inspect its transitions.
        </p>
      </div>
      <ErrorBox error={error} />
      {loading ? (
        <Loading />
      ) : (
        data && <NavigationResults key={dataset + "-" + limit} data={data} />
      )}
    </>
  );
}
