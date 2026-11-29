import { useState } from "react";
import {
  SlidersHorizontal,
  Database,
  Clock3,
  ChevronRight,
} from "lucide-react";
import { useData } from "../hooks/useData";
import { ErrorBox, Loading, Panel, Table } from "../components/Common";
import { Chart } from "../components/Controls";
type Filters = {
  method: string;
  status: string;
  endpoint: string;
  start: string;
  end: string;
};
const blank: Filters = {
  method: "",
  status: "",
  endpoint: "",
  start: "",
  end: "",
};
export default function Overview({
  dataset,
  revision,
  selected,
  navigate,
}: any) {
  const [draft, setDraft] = useState<Filters>(blank),
    [filters, setFilters] = useState<Filters>(blank),
    [filterOpen, setFilterOpen] = useState(false);
  const params = new URLSearchParams({
    dataset,
    ...Object.fromEntries(
      Object.entries(filters)
        .filter(([, v]) => v)
        .map(([k, v]) => [k, k === "start" || k === "end" ? v + "Z" : v]),
    ),
  });
  const {
    data: d,
    error,
    loading,
  } = useData("/analytics/overview?" + params, revision);
  const filterCount = Object.values(filters).filter(Boolean).length;
  const responseClasses = d
    ? [
        {
          label: "Successful",
          codes: "200–399",
          value: d.successful_percentage,
          color: "var(--green)",
        },
        {
          label: "Client errors",
          codes: "400–499",
          value: d.client_error_percentage,
          color: "var(--orange)",
        },
        {
          label: "Server errors",
          codes: "500+",
          value: d.server_error_percentage,
          color: "var(--red)",
        },
      ]
    : [];
  return (
    <>
      <div className="overview-context">
        <span>
          <Database size={14} />
          {selected.name.startsWith("NASA") ? "NASA HTTP logs" : selected.name}
        </span>
        <span>
          <Clock3 size={14} />
          UTC
        </span>
        <button
          className={"filter-toggle " + (filterOpen ? "active" : "")}
          aria-expanded={filterOpen}
          onClick={() => setFilterOpen(!filterOpen)}
        >
          <SlidersHorizontal size={15} />
          Filters{filterCount > 0 && <b>{filterCount}</b>}
        </button>
      </div>
      {filterOpen && (
        <form
          className="filter-drawer"
          onSubmit={(e) => {
            e.preventDefault();
            setFilters({ ...draft });
          }}
        >
          <div className="controls">
            <label>
              Method
              <select
                value={draft.method}
                onChange={(e) => setDraft({ ...draft, method: e.target.value })}
              >
                <option value="">All methods</option>
                {["GET", "POST", "HEAD", "PUT", "DELETE"].map((m) => (
                  <option key={m}>{m}</option>
                ))}
              </select>
            </label>
            <label>
              Status code
              <input
                placeholder="e.g. 404"
                min="100"
                max="599"
                type="number"
                value={draft.status}
                onChange={(e) => setDraft({ ...draft, status: e.target.value })}
              />
            </label>
            <label>
              Resource path
              <input
                placeholder="e.g. /history/apollo/"
                value={draft.endpoint}
                onChange={(e) =>
                  setDraft({ ...draft, endpoint: e.target.value })
                }
              />
            </label>
            <label>
              From (UTC)
              <input
                type="datetime-local"
                value={draft.start}
                onChange={(e) => setDraft({ ...draft, start: e.target.value })}
              />
            </label>
            <label>
              To (UTC)
              <input
                type="datetime-local"
                value={draft.end}
                onChange={(e) => setDraft({ ...draft, end: e.target.value })}
              />
            </label>
          </div>
          <div className="controls">
            <button className="primary" type="submit">
              Apply filters
            </button>
            <button
              type="button"
              onClick={() => {
                setDraft(blank);
                setFilters(blank);
              }}
            >
              Reset
            </button>
          </div>
        </form>
      )}
      <ErrorBox error={error} />
      {loading ? (
        <Loading />
      ) : (
        d && (
          <>
            <div className="summary-surface">
              <div className="summary-primary">
                <span className="stat-caption">
                  <i className="color-dot blue" />
                  HTTP requests
                </span>
                <strong>{d.total_requests.toLocaleString()}</strong>
                <span className="stat-foot">
                  All valid requests in this view
                </span>
              </div>
              <div className="summary-secondary">
                <div>
                  <span className="stat-caption">Distinct hosts</span>
                  <strong>{d.unique_hosts.toLocaleString()}</strong>
                  <span className="stat-foot">Anonymized identifiers</span>
                </div>
                <div>
                  <span className="stat-caption">Browsing sessions</span>
                  <strong>
                    {d.session_statistics.total_sessions.toLocaleString()}
                  </strong>
                  <span className="stat-foot">Full behavioral dataset</span>
                </div>
                <div>
                  <span className="stat-caption">Data transferred</span>
                  <strong>
                    {(d.transferred_bytes / 1024 ** 2).toLocaleString(
                      undefined,
                      { maximumFractionDigits: 1 },
                    )}
                    <small> MiB</small>
                  </strong>
                  <span className="stat-foot">Response body sizes</span>
                </div>
              </div>
            </div>
            <div className="overview-main">
              <Panel title="Request activity" subtitle="Requests per hour">
                <div className="chart-legend">
                  <span className="color-dot blue" />
                  HTTP requests
                  <span className="chart-range">
                    {d.traffic[0]?.label?.slice(0, 10)} · UTC
                  </span>
                </div>
                <Chart data={d.traffic} unit="Requests" />
                <div className="panel-footnote">
                  Successful responses and errors are both included.
                </div>
              </Panel>
              <Panel title="Response health" subtitle="Share of requests">
                <div className="response-ring">
                  <svg
                    viewBox="0 0 180 180"
                    aria-label={`${d.successful_percentage.toFixed(1)} percent successful responses`}
                    role="img"
                  >
                    <circle
                      className="ring-track"
                      cx="90"
                      cy="90"
                      r="73"
                      fill="none"
                      strokeWidth="12"
                    />
                    {responseClasses.map((s, i) => {
                      const previous = responseClasses
                        .slice(0, i)
                        .reduce((a, b) => a + b.value, 0);
                      return (
                        <circle
                          key={s.label}
                          cx="90"
                          cy="90"
                          r="73"
                          fill="none"
                          stroke={s.color}
                          strokeWidth="12"
                          pathLength="100"
                          strokeDasharray={`${s.value} ${100 - s.value}`}
                          strokeDashoffset={-previous}
                          transform="rotate(-90 90 90)"
                        />
                      );
                    })}
                  </svg>
                  <div>
                    <strong>
                      {d.successful_percentage.toFixed(1)}
                      <small>%</small>
                    </strong>
                    <span>Successful</span>
                  </div>
                </div>
                <div className="response-key">
                  {responseClasses.map((s) => (
                    <div key={s.label}>
                      <i style={{ background: s.color }} />
                      <span>
                        {s.label}
                        <small>{s.codes}</small>
                      </span>
                      <strong>{s.value.toFixed(1)}%</strong>
                    </div>
                  ))}
                </div>
              </Panel>
            </div>
            <div className="two-col">
              <Panel title="Top resources" subtitle="By request count">
                <div className="resource-list">
                  {d.endpoints.slice(0, 5).map((r: any) => (
                    <div key={r.label}>
                      <div>
                        <code title={r.label}>{r.label}</code>
                        <strong>{r.count.toLocaleString()}</strong>
                      </div>
                      <div className="resource-track">
                        <span
                          style={{
                            width:
                              (r.count / Math.max(1, d.endpoints[0]?.count)) *
                                100 +
                              "%",
                          }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
                {!d.endpoints.length && (
                  <p className="muted">
                    No resources match the selected filters.
                  </p>
                )}
                <p className="panel-footnote">
                  Includes page requests, images, and other static files.
                </p>
              </Panel>
              <Panel title="Explore your dataset">
                <div className="explore-list">
                  {[
                    {
                      title: "Page patterns",
                      text: "Find pages that appear in the same sessions.",
                      page: "Pattern Mining",
                      color: "purple",
                    },
                    {
                      title: "Browsing paths",
                      text: "See consecutive page visits.",
                      page: "Navigation Graph",
                      color: "teal",
                    },
                    {
                      title: "Algorithm comparison",
                      text: "Measure time, memory, and work.",
                      page: "Algorithm Lab",
                      color: "orange",
                    },
                  ].map(({ title, text, page, color }) => (
                    <button key={page} onClick={() => navigate(page)}>
                      <span className={"explore-marker " + color} />
                      <span>
                        <strong>{title}</strong>
                        <small>{text}</small>
                      </span>
                      <ChevronRight size={15} />
                    </button>
                  ))}
                </div>
              </Panel>
            </div>
            <details className="advanced">
              <summary>Detailed traffic breakdowns</summary>
              <div className="two-col">
                <Panel title="HTTP status codes">
                  <Chart bar semantic data={d.statuses} unit="Requests" />
                </Panel>
                <Panel title="Hourly distribution">
                  <Chart bar data={d.hourly} unit="Requests" />
                </Panel>
                <Panel title="HTTP methods">
                  <Table rows={d.methods} />
                </Panel>
                <Panel title="Response sizes">
                  <Chart bar data={d.response_sizes} unit="Requests" />
                </Panel>
                <Panel title="Most active hosts">
                  <Table rows={d.hosts} />
                </Panel>
                <Panel title="Top resource details">
                  <Table rows={d.endpoints} exportName="top-pages.csv" />
                </Panel>
              </div>
            </details>
            <p className="scope-note">
              Traffic filters apply to requests. Sessions use the full
              behavioral dataset. A host is an approximation of a visitor, not
              an individual identity.
            </p>
          </>
        )
      )}
    </>
  );
}
