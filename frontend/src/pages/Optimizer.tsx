import { useState } from "react";
import { Panel, Table, Guide } from "../components/Common";
import { Chart, NumberField, RunButton } from "../components/Controls";
export default function Optimizer({ dataset, run, busy, result }: any) {
  const [k, setK] = useState(3),
    [exact, setExact] = useState(false);
  return (
    <>
      <Guide title="What does page coverage mean?">
        <p>
          Imagine you can promote just a few pages. We choose pages that reach
          the most browsing sessions. The popularity baseline picks the busiest
          pages; greedy selection avoids overlapping audiences; exact search
          finds the optimum when the problem is small enough.
        </p>
        <p>This measures session reach, not real HTTP cache hit rate.</p>
      </Guide>
      <Panel title="How many pages can you choose?">
        <div className="controls">
          <NumberField
            label="Page budget (K)"
            value={k}
            max={100}
            onChange={setK}
          />
          <label className="checkbox">
            <input
              type="checkbox"
              checked={exact}
              onChange={(e) => setExact(e.target.checked)}
            />
            Include exact search (≤100,000 combinations)
          </label>
          <RunButton
            busy={busy}
            label="Compare coverage"
            onClick={() => run("/optimization/run", { dataset, k, exact })}
          />
        </div>
        <p className="note">
          Greedy guarantees at least 1 − 1/e ≈ 63.2% of optimum for this model.
          Session coverage is a page selection model; it does not measure actual
          HTTP cache hit rate.
        </p>
      </Panel>
      {result?.results && (
        <>
          <Panel title="Session coverage comparison">
            <Chart
              bar
              data={result.results
                .filter((r: any) => r.status === "complete")
                .map((r: any) => ({
                  label: r.method,
                  count: Math.round(r.coverage * 10000) / 100,
                }))}
            />
            <p className="note">Vertical axis: sessions covered (%)</p>
            <Table
              rows={result.results}
              columns={[
                "method",
                "status",
                "covered_sessions",
                "total_sessions",
                "coverage",
                "approximation_ratio",
                "elapsed_ns",
                "reason",
              ]}
            />
          </Panel>
          {result.results
            .filter((r: any) => r.status === "complete")
            .map((r: any) => (
              <Panel key={r.method} title={r.method + " · selected pages"}>
                <div className="page-chips">
                  {r.selected_pages.map((p: string) => (
                    <code key={p}>{p}</code>
                  ))}
                  {!r.selected_pages.length && "No pages selected"}
                </div>
                {r.iterations.length > 0 && <Table rows={r.iterations} />}
              </Panel>
            ))}
        </>
      )}
    </>
  );
}
