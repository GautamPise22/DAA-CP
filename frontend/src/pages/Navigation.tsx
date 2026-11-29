import { useState } from "react";
import { ReactFlow, Background, Controls, MarkerType } from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { useData } from "../hooks/useData";
import { ErrorBox, Loading, Panel, Table } from "../components/Common";
import { NumberField } from "../components/Controls";
export default function Navigation({ dataset }: any) {
  const [limit, setLimit] = useState(15),
    [node, setNode] = useState("");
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
          Edges count consecutive visits, including repeat visits. Select a node
          to inspect transitions.
        </p>
      </div>
      <ErrorBox error={error} />
      {loading ? (
        <Loading />
      ) : (
        data && (
          <>
            <Panel
              title="Observed navigation"
              subtitle="Drag nodes · scroll to zoom"
            >
              <div className="graph">
                <ReactFlow
                  key={dataset + "-" + limit}
                  fitView
                  defaultNodes={data.nodes.map((n: any, i: number) => ({
                    id: n.id,
                    data: { label: n.id + " (" + n.count + ")" },
                    position: {
                      x:
                        350 +
                        Math.cos((i / data.nodes.length) * 2 * Math.PI) * 400,
                      y:
                        350 +
                        Math.sin((i / data.nodes.length) * 2 * Math.PI) * 300,
                    },
                  }))}
                  defaultEdges={data.edges.map((e: any, i: number) => ({
                    id: String(i),
                    source: e.source,
                    target: e.target,
                    label: String(e.count),
                    markerEnd: { type: MarkerType.ArrowClosed },
                    style: {
                      stroke: "#4383ed",
                      strokeWidth: Math.min(5, 1 + Math.log10(e.count)),
                    },
                  }))}
                  onNodeClick={(_, n) => setNode(n.id)}
                >
                  <Background />
                  <Controls />
                </ReactFlow>
              </div>
            </Panel>
            <Panel
              title={
                node
                  ? "Transitions involving " + node
                  : "Most common transitions"
              }
            >
              <button disabled={!node} onClick={() => setNode("")}>
                Clear node selection
              </button>
              <Table
                rows={data.edges.filter(
                  (e: any) => !node || e.source === node || e.target === node,
                )}
              />
            </Panel>
            <Panel title="Frequent ordered sequences · length 3">
              <Table rows={data.sequences} />
            </Panel>
          </>
        )
      )}
    </>
  );
}
