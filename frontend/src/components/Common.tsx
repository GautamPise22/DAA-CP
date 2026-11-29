import { useState } from "react";
import {
  Download,
  Search,
  ArrowUpDown,
  Inbox,
  CircleAlert,
  LoaderCircle,
  HelpCircle,
} from "lucide-react";
import { download } from "../services/api";

export function Empty({
  text = "Select a processed dataset to begin.",
  title = "Your next discovery starts here",
  action,
  label = "Get started",
}: {
  text?: string;
  title?: string;
  action?: () => void;
  label?: string;
}) {
  return (
    <div className="empty">
      <div className="empty-icon">
        <Inbox size={26} />
      </div>
      <h3>{title}</h3>
      <p>{text}</p>
      {action && (
        <button className="primary" onClick={action}>
          {label}
        </button>
      )}
    </div>
  );
}
export function ErrorBox({ error }: { error: string }) {
  return error ? (
    <div role="alert" className="error">
      <CircleAlert size={18} />
      <div>
        <strong>Something needs your attention</strong>
        <p>{error}</p>
      </div>
    </div>
  ) : null;
}
export function Loading() {
  return (
    <div role="status" className="skeleton">
      <LoaderCircle className="spin" size={22} />
      <span>Loading your data…</span>
      <div />
      <div />
      <div />
    </div>
  );
}
export function Panel({
  title,
  children,
  subtitle,
}: {
  title: string;
  children: React.ReactNode;
  subtitle?: string;
}) {
  return (
    <section className="panel">
      <div className="panel-head">
        <h2>{title}</h2>
        {subtitle && <span>{subtitle}</span>}
      </div>
      {children}
    </section>
  );
}
export function Guide({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <details className="guide">
      <summary>
        <HelpCircle size={17} />
        {title}
        <span>Learn more</span>
      </summary>
      <div>{children}</div>
    </details>
  );
}
const names: Record<string, string> = {
  items: "Pages found together",
  count: "Occurrences",
  support: "Session share",
  confidence: "Confidence",
  lift: "Lift",
  antecedent: "When a session includes",
  consequent: "It also includes",
  median_ns: "Median time (ms)",
  min_ns: "Fastest (ms)",
  max_ns: "Slowest (ms)",
  elapsed_ns: "Runtime (ms)",
  peak_memory_bytes: "Peak memory",
  input_size: "Records tested",
  min_support: "Min. support",
  completed_runs: "Completed runs",
  output_size: "Results found",
  operations: "Algorithm work",
  status: "Run status",
  host_id: "Anonymous host",
  unique_pages: "Distinct pages",
  pages: "Visit order",
  request_count: "Requests",
  duration_seconds: "Duration (seconds)",
  response_bytes: "Response size",
  label: "Resource",
  newly_covered: "New sessions reached",
  total_covered: "Total sessions reached",
  covered_sessions: "Sessions reached",
  coverage: "Session coverage",
  approximation_ratio: "Share of optimum",
  method: "Method",
  total_sessions: "Sessions",
  selected_pages: "Selected pages",
  fraction: "Sample size",
  mean_absolute_support_error: "Avg. support error",
};
export function formatCell(key: string, value: any): string {
  if (value == null) return "—";
  if (Array.isArray(value)) return value.join(" · ");
  if (typeof value === "object") return JSON.stringify(value);
  if (typeof value === "number") {
    if (key === "mean_absolute_support_error")
      return (
        (value * 100).toLocaleString(undefined, { maximumFractionDigits: 2 }) +
        " pp"
      );
    if (
      [
        "support",
        "confidence",
        "coverage",
        "approximation_ratio",
        "min_support",
        "fraction",
        "precision",
        "recall",
        "f1",
      ].includes(key)
    )
      return (
        (value * 100).toLocaleString(undefined, { maximumFractionDigits: 1 }) +
        "%"
      );
    if (key.endsWith("_ns"))
      return (value / 1e6).toLocaleString(undefined, {
        maximumFractionDigits: 3,
      });
    if (key.endsWith("_bytes"))
      return value < 1024
        ? value + " B"
        : value < 1024 ** 2
          ? (value / 1024).toFixed(1) + " KB"
          : (value / 1024 ** 2).toFixed(2) + " MB";
    return value.toLocaleString(undefined, { maximumFractionDigits: 3 });
  }
  return (
    (
      {
        fp_growth: "FP-Growth",
        apriori: "Apriori",
        eclat: "ECLAT",
        complete: "Complete",
        operation_limit: "Work limit reached",
        timed_out: "Time limit reached",
        rejected: "Over budget",
        greedy: "Greedy selection",
        exact: "Exact solution",
        frequency: "Popularity baseline",
      } as Record<string, string>
    )[String(value)] || String(value)
  );
}
export function statusTone(value: unknown): string {
  if (typeof value === "number")
    return value >= 500
      ? "danger"
      : value >= 400
        ? "neutral"
        : value >= 200 && value < 400
          ? "success"
          : "info";
  return value === "complete"
    ? "success"
    : value === "failed"
      ? "danger"
      : "neutral";
}
export function Table({
  rows,
  columns,
  exportName,
}: {
  rows: any[];
  columns?: string[];
  exportName?: string;
}) {
  const [search, setSearch] = useState(""),
    [sort, setSort] = useState(""),
    [reverse, setReverse] = useState(false),
    [page, setPage] = useState(0);
  const keys = columns || Object.keys(rows[0] || {});
  const filtered = rows.filter((r) =>
    JSON.stringify(r).toLowerCase().includes(search.toLowerCase()),
  );
  const list = [...filtered].sort((a, b) => {
    if (!sort) return 0;
    return (
      (typeof a[sort] === "number" && typeof b[sort] === "number"
        ? a[sort] - b[sort]
        : String(a[sort]).localeCompare(String(b[sort]))) * (reverse ? -1 : 1)
    );
  });
  const currentPage = Math.min(
    page,
    Math.max(0, Math.ceil(list.length / 25) - 1),
  );
  return (
    <>
      {(rows.length > 8 || exportName) && (
        <div className="table-tools">
          <div className="search-field">
            <Search size={15} />
            <input
              aria-label="Search table"
              placeholder="Search these results"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(0);
              }}
            />
          </div>
          <span>{filtered.length.toLocaleString()} results</span>
          {exportName && (
            <button onClick={() => download(exportName, filtered)}>
              <Download size={15} />
              Export CSV
            </button>
          )}
        </div>
      )}
      <div className="table-scroll">
        <table>
          <thead>
            <tr>
              {keys.map((k) => (
                <th
                  key={k}
                  aria-sort={
                    sort === k ? (reverse ? "descending" : "ascending") : "none"
                  }
                >
                  <button
                    onClick={() => {
                      setReverse(sort === k ? !reverse : false);
                      setSort(k);
                    }}
                  >
                    {names[k] || k.replaceAll("_", " ")}
                    <ArrowUpDown size={11} />
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {list.slice(currentPage * 25, currentPage * 25 + 25).map((r, i) => (
              <tr key={i}>
                {keys.map((k) => (
                  <td
                    key={k}
                    className={
                      ["endpoint", "host_id", "source", "target"].includes(k)
                        ? "mono-cell"
                        : ""
                    }
                    title={formatCell(k, r[k])}
                  >
                    {k === "status" ? (
                      <span className={"status-pill " + statusTone(r[k])}>
                        {formatCell(k, r[k])}
                      </span>
                    ) : typeof r[k] === "object" &&
                      r[k] !== null &&
                      !Array.isArray(r[k]) ? (
                      <details className="cell-details">
                        <summary>View details</summary>
                        <pre>{JSON.stringify(r[k], null, 2)}</pre>
                      </details>
                    ) : (
                      formatCell(k, r[k])
                    )}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
        {!list.length && (
          <p className="muted pad">
            No results yet. Try a different threshold or search.
          </p>
        )}
      </div>
      {list.length > 25 && (
        <div className="pagination">
          <span>
            Showing {currentPage * 25 + 1}–
            {Math.min((currentPage + 1) * 25, list.length)} of{" "}
            {list.length.toLocaleString()}
          </span>
          <button
            disabled={!currentPage}
            onClick={() => setPage(currentPage - 1)}
          >
            Previous
          </button>
          <button
            disabled={(currentPage + 1) * 25 >= list.length}
            onClick={() => setPage(currentPage + 1)}
          >
            Next
          </button>
        </div>
      )}
    </>
  );
}
