import { useState } from "react";
import { useData } from "../hooks/useData";
import {
  Empty,
  ErrorBox,
  Panel,
  Table,
  Guide,
  formatCell,
} from "../components/Common";
import { Chart, NumberField, RunButton } from "../components/Controls";
import Education from "../visualizations/Education";
export default function Lab({ dataset, run, busy, revision, sampling }: any) {
  const [experiment, setExperiment] = useState("mining"),
    [sizes, setSizes] = useState("1000,10000"),
    [supports, setSupports] = useState("20,10,5"),
    [runs, setRuns] = useState(5),
    [seed, setSeed] = useState(42),
    [distribution, setDistribution] = useState("real"),
    [sampleAlgorithm, setSampleAlgorithm] = useState("eclat"),
    [support, setSupport] = useState(10),
    [trials, setTrials] = useState(5),
    [chartSize, setChartSize] = useState(""),
    [chartSupport, setChartSupport] = useState(""),
    [chartDistribution, setChartDistribution] = useState("real");
  const data = useData("/benchmarks/results?limit=1000", revision);
  const rows =
    data.data?.rows.filter(
      (r: any) => r.dataset === dataset && r.experiment === experiment,
    ) || [];
  const availableSizes = [
    ...new Set<number>(rows.map((r: any) => r.input_size)),
  ].sort((a, b) => b - a);
  const availableSupports = [
    ...new Set<number>(
      rows.map((r: any) => r.min_support).filter((s: any) => s != null),
    ),
  ].sort((a, b) => b - a);
  const chosenSize = availableSizes.includes(Number(chartSize))
    ? Number(chartSize)
    : availableSizes[0];
  const chosenSupport = availableSupports.includes(Number(chartSupport))
    ? Number(chartSupport)
    : availableSupports[0];
  const comparisonRows = rows.filter(
    (r: any) =>
      r.input_size === chosenSize &&
      (experiment !== "mining" || r.min_support === chosenSupport) &&
      (experiment !== "sorting" || r.distribution === chartDistribution),
  );
  const uniqueComparisons = [
    ...new Map<string, any>(
      comparisonRows.map((r: any) => [r.algorithm, r] as [string, any]),
    ).values(),
  ];
  return (
    <>
      <Guide title="What should I compare first?">
        <p>
          Start with <strong>Mining</strong> to compare three approaches to the
          same task. Every strategy receives identical data. Results show median
          runtime across repeated runs and a separate memory measurement. Select
          Sorting or Coverage to compare those strategies instead.
        </p>
      </Guide>
      <Panel title="Set up a fair comparison">
        <div className="controls">
          <label>
            Experiment
            <select
              value={experiment}
              onChange={(e) => setExperiment(e.target.value)}
            >
              <option value="mining">Frequent pattern mining</option>
              <option value="sorting">Sorting comparison</option>
              <option value="optimization">Coverage optimization</option>
            </select>
          </label>
          <label>
            Input sizes (comma separated)
            <input value={sizes} onChange={(e) => setSizes(e.target.value)} />
          </label>
          {experiment === "mining" && (
            <label>
              Support thresholds (%)
              <input
                value={supports}
                onChange={(e) => setSupports(e.target.value)}
              />
            </label>
          )}
          <NumberField
            label="Repeated timing runs"
            value={runs}
            min={1}
            max={10}
            onChange={setRuns}
          />
          <NumberField
            label="Random seed"
            value={seed}
            min={0}
            onChange={setSeed}
          />
          {experiment === "sorting" && (
            <label>
              Sorting distribution
              <select
                value={distribution}
                onChange={(e) => setDistribution(e.target.value)}
              >
                {["real", "random", "sorted", "reverse", "duplicates"].map(
                  (d) => (
                    <option key={d}>{d}</option>
                  ),
                )}
              </select>
            </label>
          )}
          <RunButton
            busy={busy}
            onClick={() =>
              run("/benchmarks/run", {
                dataset,
                experiment,
                sizes: sizes.split(",").map(Number),
                supports: supports.split(",").map((v) => Number(v) / 100),
                runs,
                seed,
                distributions: [distribution],
                max_itemset_size: 3,
              })
            }
          />
        </div>
        <p className="note">
          Identical inputs per algorithm. Loading excluded. Timing and
          tracemalloc profiling run separately. Actual input size is reported
          when a requested size exceeds available records.
        </p>
      </Panel>
      <ErrorBox error={data.error} />
      {rows.length > 0 ? (
        <>
          <div className="comparison-controls">
            <div>
              <span className="eyebrow">MEASURED RESULTS</span>
              <h2>Compare the same workload</h2>
            </div>
            <div className="controls">
              <label>
                Input size
                <select
                  value={chosenSize ?? ""}
                  onChange={(e) => setChartSize(e.target.value)}
                >
                  {availableSizes.map((n) => (
                    <option key={n} value={n}>
                      {n.toLocaleString()} records
                    </option>
                  ))}
                </select>
              </label>
              {experiment === "mining" && (
                <label>
                  Minimum support
                  <select
                    value={chosenSupport ?? ""}
                    onChange={(e) => setChartSupport(e.target.value)}
                  >
                    {availableSupports.map((n) => (
                      <option key={n} value={n}>
                        {n * 100}%
                      </option>
                    ))}
                  </select>
                </label>
              )}
              {experiment === "sorting" && (
                <label>
                  Input order
                  <select
                    value={chartDistribution}
                    onChange={(e) => setChartDistribution(e.target.value)}
                  >
                    {["real", "random", "sorted", "reverse", "duplicates"].map(
                      (d) => (
                        <option key={d}>{d}</option>
                      ),
                    )}
                  </select>
                </label>
              )}
            </div>
          </div>
          <div className="two-col">
            <Panel title="Measured median runtime" subtitle="Milliseconds">
              <Chart
                bar
                unit="Milliseconds"
                data={uniqueComparisons
                  .filter((r: any) => r.median_ns != null)
                  .map((r: any) => ({
                    label: formatCell("algorithm", r.algorithm),
                    count: r.median_ns / 1e6,
                  }))}
              />
            </Panel>
            <Panel
              title="Measured peak Python memory"
              subtitle="MiB · tracemalloc"
            >
              <Chart
                bar
                data={uniqueComparisons
                  .filter((r: any) => r.peak_memory_bytes != null)
                  .map((r: any) => ({
                    label: formatCell("algorithm", r.algorithm),
                    count: r.peak_memory_bytes / 1024 ** 2,
                  }))}
              />
            </Panel>
          </div>
          <Panel title="Measured experiments">
            <div className="controls">
              <a className="button" href="/api/benchmarks/export?format=csv">
                Download all CSV
              </a>
              <a className="button" href="/api/benchmarks/export?format=json">
                Download all JSON
              </a>
            </div>
            <Table
              rows={rows}
              columns={[
                "algorithm",
                "experiment",
                "distribution",
                "input_size",
                "min_support",
                "completed_runs",
                "median_ns",
                "peak_memory_bytes",
                "output_size",
                "operations",
                "status",
              ]}
            />
          </Panel>
        </>
      ) : (
        <Empty text="Run a benchmark to populate actual measurements. No prefilled or simulated benchmark results are shown." />
      )}
      <Panel title="Monte Carlo sampling · approximate mining">
        <div className="controls">
          <label>
            Mining algorithm
            <select
              value={sampleAlgorithm}
              onChange={(e) => setSampleAlgorithm(e.target.value)}
            >
              {["apriori", "eclat", "fp_growth"].map((a) => (
                <option key={a}>{a}</option>
              ))}
            </select>
          </label>
          <NumberField
            label="Minimum support (%)"
            value={support}
            min={0.1}
            max={100}
            step={0.1}
            onChange={setSupport}
          />
          <NumberField
            label="Trials per sample fraction"
            value={trials}
            min={1}
            max={20}
            onChange={setTrials}
          />
          <RunButton
            busy={busy}
            label="Evaluate 5 / 10 / 25 / 50 / 100%"
            onClick={() =>
              run(
                "/sampling/run",
                {
                  dataset,
                  algorithm: sampleAlgorithm,
                  min_support: support / 100,
                  max_itemset_size: 3,
                  trials,
                  seed,
                  fractions: [0.05, 0.1, 0.25, 0.5, 1],
                },
                "Sampling",
              )
            }
          />
        </div>
        <p className="note">
          Samples without replacement; seed varies by trial. Randomized Quick
          Sort is Las Vegas: correct output, randomized work. Sampled mining is
          Monte Carlo: controlled cost with potentially missed or spurious
          frequent patterns.
        </p>
        {sampling && (
          <>
            <Table
              rows={sampling.aggregates}
              exportName="sampling-aggregates.csv"
            />
            <Table rows={sampling.trials} exportName="sampling-trials.csv" />
          </>
        )}
      </Panel>
      <Panel title="Algorithm workbench">
        <Education />
      </Panel>
      <Panel title="Theoretical reference">
        <Table
          rows={[
            {
              algorithm: "Merge Sort",
              time: "O(n log n)",
              space: "O(n)",
              paradigm: "Divide and conquer",
              recurrence: "2T(n/2) + O(n)",
            },
            {
              algorithm: "Randomized Quick Sort",
              time: "Expected O(n log n); worst O(n²)",
              space: "O(log n) stack + O(n) returned copy",
              paradigm: "Randomized divide and conquer",
            },
            {
              algorithm: "Apriori",
              time: "O(Σk N Ck k + candidate joins)",
              space: "Candidate frontier + outputs",
              paradigm: "Level-wise pruning",
            },
            {
              algorithm: "ECLAT",
              time: "Search nodes × TID intersection cost",
              space: "Vertical sets + DFS frontier + outputs",
              paradigm: "Backtracking",
            },
            {
              algorithm: "FP-Growth",
              time: "Tree construction + conditional trees; exponential outputs possible",
              space: "Trees + recursion + outputs",
              paradigm: "Pattern growth",
            },
            {
              algorithm: "Greedy Maximum Coverage",
              time: "O(K m N) with set differences",
              space: "O(m N)",
              paradigm: "Greedy approximation",
            },
          ]}
        />
      </Panel>
    </>
  );
}
