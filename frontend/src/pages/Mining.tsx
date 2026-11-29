import { useState } from "react";
import { Layers, CheckCircle2, Timer, GitCompareArrows } from "lucide-react";
import { Panel, Table, Guide } from "../components/Common";
import { NumberField, RunButton } from "../components/Controls";
const algorithms = [
  {
    id: "eclat",
    name: "ECLAT",
    label: "Backtracking",
    description:
      "Intersects session lists to explore page combinations. A clear example of backtracking.",
  },
  {
    id: "apriori",
    name: "Apriori",
    label: "Candidate pruning",
    description:
      "Builds patterns one page at a time and removes combinations that cannot be frequent.",
  },
  {
    id: "fp_growth",
    name: "FP-Growth",
    label: "Pattern growth",
    description:
      "Compresses shared page combinations into a tree, then grows frequent patterns.",
  },
];
export default function Mining({ dataset, run, busy, result }: any) {
  const [algorithm, setAlgorithm] = useState("eclat"),
    [support, setSupport] = useState(10),
    [size, setSize] = useState(3),
    [comparison, setComparison] = useState(true),
    [tab, setTab] = useState("");
  const entries = Object.entries(result?.result?.algorithms || {}) as [
    string,
    any,
  ][];
  const agree =
    entries.length > 1 &&
    entries.every(
      ([, r]) =>
        r.status === "complete" &&
        JSON.stringify(r.itemsets) === JSON.stringify(entries[0][1].itemsets),
    );
  const active = entries.find(([name]) => name === tab) || entries[0];
  return (
    <>
      <Guide title="What is a frequent page pattern?">
        <p>
          A pattern is a group of pages that appear in the same browsing
          session. A <strong>10% minimum support</strong> means the group must
          appear in at least 10 out of every 100 sessions. Visit order does not
          matter here.
        </p>
        <p>
          Start with 10% and up to 3 pages. Lower the threshold to find less
          common combinations; this can take longer.
        </p>
      </Guide>
      <Panel
        title="Mining method"
        subtitle="Same patterns. Different strategies."
      >
        <div className="algorithm-choices">
          {algorithms.map((a) => (
            <button
              key={a.id}
              data-algorithm={a.id}
              className={
                "algorithm-choice " + (algorithm === a.id ? "chosen" : "")
              }
              aria-pressed={algorithm === a.id}
              onClick={() => setAlgorithm(a.id)}
            >
              <div>
                <strong>{a.name}</strong>
                <span className="radio-mark" />
              </div>
              <span className="choice-label">{a.label}</span>
              <p>{a.description}</p>
            </button>
          ))}
        </div>
        <div className="mining-settings">
          <div>
            <label htmlFor="support">
              Minimum support <strong>{support}% of sessions</strong>
            </label>
            <input
              id="support"
              type="range"
              min="1"
              max="100"
              value={support}
              onChange={(e) => setSupport(Number(e.target.value))}
            />
            <div className="range-labels">
              <span>More patterns · more work</span>
              <span>Fewer, stronger patterns</span>
            </div>
          </div>
          <NumberField
            label="Pages in each pattern (up to)"
            value={size}
            min={1}
            max={10}
            onChange={setSize}
          />
        </div>
        <div className="action-bar">
          <label className="checkbox">
            <input
              type="checkbox"
              checked={comparison}
              onChange={(e) => setComparison(e.target.checked)}
            />
            <span>
              Compare all three algorithms
              <small>Check that their results agree.</small>
            </span>
          </label>
          <RunButton
            busy={busy}
            label={busy ? "Discovering patterns…" : "Discover patterns"}
            onClick={() =>
              run("/mining/run", {
                dataset,
                algorithm,
                min_support: support / 100,
                max_itemset_size: size,
                comparison,
              })
            }
          />
        </div>
      </Panel>
      {active ? (
        <>
          <div className="result-heading">
            <div>
              <span className="eyebrow">DISCOVERY RESULTS</span>
              <h2>Pages that appear together</h2>
            </div>
            <span className="badge">
              Maximum {active[1].max_itemset_size} pages per pattern
            </span>
          </div>
          <div
            className="result-tabs"
            role="tablist"
            aria-label="Mining algorithm results"
          >
            {entries.map(([name, r]) => (
              <button
                key={name}
                role="tab"
                aria-selected={active[0] === name}
                onClick={() => setTab(name)}
              >
                {algorithms.find((a) => a.id === name)?.name}
                <span>{r.itemsets.length}</span>
              </button>
            ))}
          </div>
          <div className="result-summary">
            <div>
              <Layers size={19} />
              <span>
                <strong>{active[1].itemsets.length}</strong> patterns found
              </span>
            </div>
            <div>
              <Timer size={19} />
              <span>
                <strong>{(active[1].elapsed_ns / 1e6).toFixed(2)} ms</strong>{" "}
                measured runtime
              </span>
            </div>
            <div>
              <CheckCircle2 size={19} />
              <span>
                <strong>
                  {active[1].status === "complete"
                    ? "Complete"
                    : active[1].status.replaceAll("_", " ")}
                </strong>{" "}
                within chosen size limit
              </span>
            </div>
          </div>
          {entries.length > 1 && (
            <p className="result-note">
              <GitCompareArrows size={17} />
              {entries.every(([, r]) => r.status === "complete")
                ? agree
                  ? "All selected algorithms returned identical patterns and support counts."
                  : "The completed algorithms returned different patterns. Inspect each result before using it."
                : "At least one algorithm stopped early. Its patterns are partial results."}
            </p>
          )}
          <Panel
            title="Frequent patterns"
            subtitle={`At least ${active[1].min_count} of ${active[1].transaction_count} sessions`}
          >
            <Table
              key={active[0]}
              rows={active[1].itemsets}
              columns={["items", "count", "support"]}
              exportName={active[0] + "-patterns.csv"}
            />
          </Panel>
          <details className="advanced">
            <summary>Algorithm operation counts</summary>
            <Table rows={[active[1].statistics]} />
          </details>
        </>
      ) : (
        <div className="inline-empty">
          <Layers size={19} />
          <div>
            <strong>No results yet</strong>
            <p>
              Run the selected method to see frequent page combinations and
              measured performance.
            </p>
          </div>
        </div>
      )}
    </>
  );
}
