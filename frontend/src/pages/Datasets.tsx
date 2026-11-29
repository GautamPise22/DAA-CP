import { useState } from "react";
import { Upload } from "lucide-react";
import { useData } from "../hooks/useData";
import { ErrorBox, Loading, Panel, Table, Guide } from "../components/Common";
import { NumberField, RunButton } from "../components/Controls";
export default function Datasets({
  catalog,
  selected,
  run,
  busy,
  refresh,
  selectDataset,
}: any) {
  const [filename, setFilename] = useState(""),
    [limit, setLimit] = useState(10000),
    [timeout, setTimeoutMinutes] = useState(30),
    [kind, setKind] = useState("access_logs"),
    [sorting, setSorting] = useState("merge"),
    [removeQuery, setRemoveQuery] = useState(true),
    [excludeStatic, setExcludeStatic] = useState(true),
    [statuses, setStatuses] = useState(""),
    [error, setError] = useState(""),
    [uploading, setUploading] = useState(false);
  const preview = useData(
    selected ? "/datasets/" + selected.id + "/preview" : null,
  );
  async function upload(file: File) {
    setUploading(true);
    setError("");
    try {
      const body = new FormData();
      body.append("file", file);
      const response = await fetch("/api/datasets/import", {
        method: "POST",
        body,
      });
      const d = await response.json();
      if (!response.ok) throw new Error(d.error?.message || "Upload failed");
      setFilename(d.filename);
      refresh();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setUploading(false);
    }
  }
  return (
    <>
      <Guide title="How do I get from a log file to useful insights?">
        <p>
          <strong>Add a file</strong> from your computer,{" "}
          <strong>prepare it</strong> with the settings below, then{" "}
          <strong>select the ready dataset</strong>. LogScope keeps all valid
          HTTP requests for traffic analytics and creates a separate set of
          successful page visits for behavioral analysis.
        </p>
      </Guide>
      <div className="dataset-library">
        {catalog.data?.datasets.map((d: any) => (
          <button
            key={d.id}
            className={
              "dataset-card " + (selected?.id === d.id ? "chosen" : "")
            }
            disabled={busy}
            onClick={() => selectDataset(d.id)}
          >
            <div className="dataset-card-top">
              <span className="dataset-monogram">
                {d.kind === "access_logs" ? "LOG" : "TXN"}
              </span>
              <span className="status-pill success">
                {selected?.id === d.id ? "Selected" : "Ready to explore"}
              </span>
            </div>
            <h2>
              {d.name.startsWith("NASA")
                ? "NASA HTTP logs"
                : d.name.startsWith("BMS")
                  ? "BMS WebView"
                  : d.name}
            </h2>
            <p>
              {d.kind === "access_logs"
                ? "Server traffic & browsing behavior"
                : "Page transactions for pattern mining"}
            </p>
            <div className="dataset-card-stats">
              <span>
                <strong>
                  {(
                    d.report.parsed_records ||
                    d.report.total_sessions ||
                    0
                  ).toLocaleString()}
                </strong>
                {d.kind === "access_logs" ? "requests" : "transactions"}
              </span>
              <span>
                <strong>
                  {(d.report.total_sessions || 0).toLocaleString()}
                </strong>
                sessions
              </span>
            </div>
            <small>{d.name}</small>
          </button>
        ))}
      </div>
      <div className="two-col">
        <Panel title="Add a file">
          <p className="muted">
            Apache Common / Combined access logs, gzip files, or integer SPMF
            transactions. Maximum 100 MB by default.
          </p>
          <label className="upload">
            <Upload size={24} />
            <strong>
              {uploading ? "Uploading…" : "Choose a dataset file"}
            </strong>
            <input
              aria-label="Upload dataset"
              type="file"
              accept=".log,.txt,.gz"
              disabled={uploading}
              onChange={(e) => {
                if (e.target.files?.[0]) void upload(e.target.files[0]);
              }}
            />
          </label>
          <p className="note">
            NASA acquisition:{" "}
            <code>
              python scripts/download_datasets.py --dataset nasa --limit 10000
            </code>
          </p>
          <ErrorBox error={error} />
        </Panel>
        <Panel title="Prepare your dataset">
          <div className="controls">
            <label>
              Raw file
              <select
                value={filename}
                onChange={(e) => setFilename(e.target.value)}
              >
                <option value="">Select raw file</option>
                {catalog.data?.raw_files.map((f: any) => (
                  <option key={f.name}>{f.name}</option>
                ))}
              </select>
            </label>
            <label>
              Format
              <select value={kind} onChange={(e) => setKind(e.target.value)}>
                <option value="access_logs">Access logs</option>
                <option value="transactions">SPMF transactions</option>
              </select>
            </label>
            <NumberField
              label="Record limit"
              value={limit}
              min={1}
              max={100000}
              onChange={setLimit}
            />
          </div>
          <details className="advanced">
            <summary>Advanced cleaning & session settings</summary>
            <div className="controls">
              <NumberField
                label="Inactivity timeout (min)"
                value={timeout}
                min={1}
                onChange={setTimeoutMinutes}
              />
              <label>
                Sorting
                <select
                  value={sorting}
                  onChange={(e) => setSorting(e.target.value)}
                >
                  <option value="merge">Merge Sort</option>
                  <option value="quick">Randomized Quick Sort</option>
                </select>
              </label>
              <label>
                Behavioral status codes
                <input
                  placeholder="Default: 200–399"
                  value={statuses}
                  onChange={(e) => setStatuses(e.target.value)}
                />
              </label>

              <label className="checkbox">
                <input
                  type="checkbox"
                  checked={removeQuery}
                  onChange={(e) => setRemoveQuery(e.target.checked)}
                />
                Remove query parameters
              </label>
              <label className="checkbox">
                <input
                  type="checkbox"
                  checked={excludeStatic}
                  onChange={(e) => setExcludeStatic(e.target.checked)}
                />
                Exclude static files from mining
              </label>
            </div>
          </details>
          <RunButton
            busy={busy || !filename}
            label="Prepare dataset"
            onClick={() =>
              run("/datasets/preprocess", {
                filename,
                limit,
                timeout_minutes: timeout,
                remove_query: removeQuery,
                exclude_static: excludeStatic,
                statuses: statuses ? statuses.split(",").map(Number) : null,
                sorting,
                kind,
              })
            }
          />
          <p className="note">
            General analytics retain every valid request, including errors and
            static files.
          </p>
        </Panel>
      </div>
      <details className="advanced">
        <summary>Inspect processing reports & parsed records</summary>
        <Panel title="Dataset processing details">
          <Table
            rows={
              catalog.data?.datasets.map((d: any) => ({
                id: d.id,
                name: d.name,
                kind: d.kind,
                ...d.report,
              })) || []
            }
            columns={[
              "id",
              "name",
              "kind",
              "parsed_records",
              "malformed_records",
              "filtered_records",
              "total_sessions",
              "processing_seconds",
            ]}
          />
        </Panel>
        {selected && (
          <>
            <Panel title="Preprocessing report">
              <Table rows={[selected.report]} exportName="preprocessing.csv" />
            </Panel>
            <Panel title="Parsed preview · anonymized hosts">
              <ErrorBox error={preview.error} />
              {preview.loading ? (
                <Loading />
              ) : (
                <Table
                  rows={(preview.data?.records || []).map(
                    (r: any, i: number) =>
                      Array.isArray(r) ? { transaction: i + 1, pages: r } : r,
                  )}
                />
              )}
            </Panel>
          </>
        )}
      </details>
    </>
  );
}
