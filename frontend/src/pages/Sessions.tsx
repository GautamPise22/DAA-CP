import { useState } from "react";
import { useData } from "../hooks/useData";
import { ErrorBox, Loading, Panel, Table } from "../components/Common";
import { Chart } from "../components/Controls";
export default function Sessions({ dataset }: any) {
  const [offset, setOffset] = useState(0);
  const d = useData(`/sessions?dataset=${dataset}&offset=${offset}`);
  const s = useData("/sessions/statistics?dataset=" + dataset);
  return (
    <>
      <p className="note">
        Sessions preserve repeated visits. Transactions contain each page once.
        A new session begins after more than 30 minutes of inactivity
        (configurable during preprocessing).
      </p>
      <ErrorBox error={d.error || s.error} />
      {s.data && (
        <>
          <div className="metrics">
            <div className="metric">
              <span>Total sessions</span>
              <strong>{s.data.total_sessions.toLocaleString()}</strong>
            </div>
            <div className="metric">
              <span>Average duration</span>
              <strong>{s.data.average_duration_seconds.toFixed(1)} s</strong>
            </div>
            <div className="metric">
              <span>Average requests</span>
              <strong>{s.data.average_requests.toFixed(2)}</strong>
            </div>
          </div>
          <div className="two-col">
            <Panel title="Entry pages">
              <Table
                rows={s.data.entry_pages.map(([page, count]: any) => ({
                  page,
                  count,
                }))}
              />
            </Panel>
            <Panel title="Exit pages">
              <Table
                rows={s.data.exit_pages.map(([page, count]: any) => ({
                  page,
                  count,
                }))}
              />
            </Panel>
          </div>
          <Panel title="Session length distribution">
            <Chart bar data={s.data.length_distribution} />
          </Panel>
        </>
      )}
      {d.loading ? (
        <Loading />
      ) : (
        d.data && (
          <Panel title="Ordered sessions">
            <Table
              rows={d.data.sessions}
              columns={[
                "id",
                "host_id",
                "start",
                "duration_seconds",
                "request_count",
                "pages",
                "unique_pages",
              ]}
            />
            <div className="pagination">
              <button
                disabled={!offset}
                onClick={() => setOffset(Math.max(0, offset - 25))}
              >
                Previous sessions
              </button>
              <span>
                {offset + 1}–{Math.min(offset + 25, d.data.total)} of{" "}
                {d.data.total}
              </span>
              <button
                disabled={offset + 25 >= d.data.total}
                onClick={() => setOffset(offset + 25)}
              >
                Next sessions
              </button>
            </div>
          </Panel>
        )
      )}
    </>
  );
}
