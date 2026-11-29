import { useState } from "react";
import {
  ResponsiveContainer,
  ScatterChart,
  Scatter,
  XAxis,
  YAxis,
  Tooltip,
  ZAxis,
} from "recharts";
import { api } from "../services/api";
import { Empty, ErrorBox, Panel, Table, Guide } from "../components/Common";
import { NumberField, RunButton } from "../components/Controls";
export default function Rules({ mining, navigate }: any) {
  const [confidence, setConfidence] = useState(50),
    [lift, setLift] = useState(1),
    [limit, setLimit] = useState(100),
    [data, setData] = useState<any>(null),
    [error, setError] = useState(""),
    [loading, setLoading] = useState(false);
  async function generate() {
    setLoading(true);
    setError("");
    try {
      setData(
        await api("/association-rules", {
          run_id: mining.id,
          min_confidence: confidence / 100,
          min_lift: lift,
          limit,
        }),
      );
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }
  if (!mining)
    return (
      <Empty
        title="Find patterns first. Explain their relationships next."
        text="Association rules build on a completed pattern mining run. Discover frequent pages together, then return here to see how strongly they are connected."
        action={() => navigate("Pattern Mining")}
        label="Discover patterns"
      />
    );
  return (
    <>
      <Guide title="How do I read an association rule?">
        <p>
          A rule says: sessions containing one group of pages often contain
          another. <strong>Confidence</strong> is how often this happens.{" "}
          <strong>Lift above 1</strong> means the relationship is stronger than
          chance. Rules do not tell you which page was visited first.
        </p>
      </Guide>
      <Panel title="Choose which relationships to show">
        <div className="controls">
          <NumberField
            label="Minimum confidence (%)"
            value={confidence}
            max={100}
            step={5}
            onChange={setConfidence}
          />
          <NumberField
            label="Minimum lift"
            value={lift}
            step={0.1}
            onChange={setLift}
          />
          <NumberField
            label="Maximum displayed rules"
            value={limit}
            min={1}
            max={10000}
            onChange={setLimit}
          />
          <RunButton
            busy={loading}
            label="Generate rules"
            onClick={() => void generate()}
          />
        </div>
        <p className="note">
          Association measures co-occurrence, not chronological navigation or
          causation. Support comes from the selected mining run.
        </p>
      </Panel>
      <ErrorBox error={error} />
      {data && (
        <>
          <Panel title="Confidence and lift" subtitle="Bubble size = support">
            <div className="chart">
              <ResponsiveContainer width="100%" height="100%">
                <ScatterChart>
                  <XAxis type="number" dataKey="confidence" name="Confidence" />
                  <YAxis type="number" dataKey="lift" name="Lift" />
                  <ZAxis dataKey="support" range={[30, 300]} />
                  <Tooltip cursor={{ strokeDasharray: "3 3" }} />
                  <Scatter data={data.rules} fill="#4383ed" />
                </ScatterChart>
              </ResponsiveContainer>
            </div>
          </Panel>
          <Panel title="Association rules">
            <Table rows={data.rules} exportName="association-rules.csv" />
          </Panel>
        </>
      )}
    </>
  );
}
