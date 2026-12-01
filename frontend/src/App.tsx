import { useEffect, useState } from "react";
import {
  Activity,
  Database,
  Users,
  Layers,
  GitBranch,
  Network,
  HardDrive,
  FlaskConical,
  BookOpen,
  Sun,
  Moon,
  Square,
  RefreshCw,
  ChevronRight,
  Menu,
  X,
} from "lucide-react";
import { api } from "./services/api";
import { useData } from "./hooks/useData";
import { Empty, ErrorBox, Loading } from "./components/Common";
import Overview from "./pages/Overview";
import Datasets from "./pages/Datasets";
import Sessions from "./pages/Sessions";
import Mining from "./pages/Mining";
import Rules from "./pages/Rules";
import Navigation from "./pages/Navigation";
import Optimizer from "./pages/Optimizer";
import Lab from "./pages/Lab";
import Documentation from "./pages/Documentation";
const nav = [
  ["Overview", Activity],
  ["Datasets", Database],
  ["User Sessions", Users],
  ["Pattern Mining", Layers],
  ["Association Rules", GitBranch],
  ["Navigation Graph", Network],
  ["Cache Optimizer", HardDrive],
  ["Algorithm Lab", FlaskConical],
  ["Documentation", BookOpen],
] as const;
const descriptions: Record<string, string> = {
  Overview: "Traffic, sessions, and response health.",
  Datasets: "Import real logs and prepare reproducible datasets.",
  "User Sessions": "Explore approximate, host-based browsing sessions.",
  "Pattern Mining": "Discover pages that frequently appear together.",
  "Association Rules": "Measure relationships between unordered page sets.",
  "Navigation Graph": "Follow the transitions observed in ordered sessions.",
  "Cache Optimizer": "Select pages that cover the most sessions.",
  "Algorithm Lab": "Compare runtime, memory, and algorithmic work.",
  Documentation: "The algorithms, evidence, and decisions behind LogScope.",
};
export default function App() {
  const [mobileNav, setMobileNav] = useState(false);
  const [page, setPage] = useState("Overview"),
    [dataset, setDataset] = useState(
      localStorage.getItem("logscope-dataset") || "",
    ),
    [revision, setRevision] = useState(0),
    [dark, setDark] = useState(
      localStorage.getItem("logscope-theme") === "dark",
    );
  const [job, setJob] = useState<any>(null),
    [jobPage, setJobPage] = useState(""),
    [error, setError] = useState(""),
    [mining, setMining] = useState<any>(null),
    [optimization, setOptimization] = useState<any>(null),
    [sampling, setSampling] = useState<any>(null);
  const catalog = useData("/datasets", revision);
  useEffect(() => {
    if (catalog.data?.datasets.length) {
      setDataset((current: string) =>
        catalog.data.datasets.some((d: any) => d.id === current)
          ? current
          : (
              catalog.data.datasets.find(
                (d: any) => d.kind === "access_logs",
              ) || catalog.data.datasets[0]
            ).id,
      );
    }
  }, [catalog.data]);
  const busy = !!job && ["queued", "running"].includes(job.status);
  useEffect(() => {
    document.documentElement.dataset.theme = dark ? "dark" : "light";
    localStorage.setItem("logscope-theme", dark ? "dark" : "light");
  }, [dark]);
  useEffect(() => {
    localStorage.setItem("logscope-dataset", dataset);
  }, [dataset]);
  useEffect(() => {
    if (!busy) return;
    let active = true;
    const timer = setInterval(() => {
      api("/jobs/" + job.id)
        .then((j) => {
          if (!active) return;
          setJob(j);
          if (!["queued", "running"].includes(j.status)) {
            setRevision((n) => n + 1);
            if (jobPage === "Datasets" && j.result?.id) setDataset(j.result.id);
            if (jobPage === "Pattern Mining") setMining(j);
            if (jobPage === "Cache Optimizer") setOptimization(j.result);
            if (jobPage === "Sampling") setSampling(j.result);
          }
        })
        .catch((e) => {
          setError(e.message);
        });
    }, 500);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [busy, job?.id, jobPage]);
  async function run(path: string, body: any, origin = page) {
    setError("");
    try {
      const j = await api(path, body);
      setJob(j);
      setJobPage(origin);
      if (!["queued", "running"].includes(j.status)) {
        setRevision((n) => n + 1);
        if (origin === "Datasets" && j.result?.id) setDataset(j.result.id);
        if (origin === "Pattern Mining") setMining(j);
        if (origin === "Cache Optimizer") setOptimization(j.result);
        if (origin === "Sampling") setSampling(j.result);
      }
    } catch (e) {
      setError((e as Error).message);
    }
  }
  const selected = catalog.data?.datasets.find((d: any) => d.id === dataset);
  const navigate = (name: string) => {
    setPage(name);
    setMobileNav(false);
    setError("");
    window.scrollTo({
      top: 0,
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "auto"
        : "smooth",
    });
  };
  const groups = [
    ["Workspace", nav.slice(0, 3)],
    ["Analysis", nav.slice(3, 7)],
    ["Research", nav.slice(7)],
  ] as const;
  const incompatible =
    selected?.kind === "transactions" &&
    ["Overview", "User Sessions", "Navigation Graph"].includes(page);
  return (
    <div className={"app " + (mobileNav ? "nav-open" : "")}>
      {mobileNav && (
        <button
          className="nav-backdrop"
          aria-label="Close navigation"
          onClick={() => setMobileNav(false)}
        />
      )}
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-icon">
            <img
              src="/logscope.svg"
              width="35"
              height="35"
              alt=""
              aria-hidden="true"
            />
          </div>
          <div>
            LogScope<small>Analytics workspace</small>
          </div>
        </div>
        <nav aria-label="Main navigation">
          {groups.map(([label, entries]) => (
            <div className="nav-group" key={label}>
              <div className="nav-label">{label}</div>
              {entries.map(([name, Icon]) => (
                <button
                  key={name}
                  className={page === name ? "selected" : ""}
                  data-page={name}
                  aria-current={page === name ? "page" : undefined}
                  onClick={() => navigate(name)}
                >
                  <span className="nav-icon">
                    <Icon size={15} strokeWidth={1.8} />
                  </span>
                  <span>{name}</span>
                </button>
              ))}
            </div>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="academic">
            <FlaskConical size={18} />
            <div>
              VIT Pune
              <small>Design & Analysis of Algorithms</small>
            </div>
          </div>
        </div>
      </aside>
      <div className="main">
        <header>
          <div className="breadcrumb">
            <button
              className="mobile-menu"
              aria-label={mobileNav ? "Close menu" : "Open menu"}
              aria-expanded={mobileNav}
              onClick={() => setMobileNav(!mobileNav)}
            >
              {mobileNav ? <X size={19} /> : <Menu size={19} />}
            </button>
            <span className="workspace-mark">LogScope</span>
            <ChevronRight size={12} />
            <span>Local workspace</span>
          </div>
          <div className="header-right">
            <span className="local">On-device</span>
            <button
              aria-label="Refresh data"
              title="Refresh dataset and results"
              onClick={() => setRevision((n) => n + 1)}
            >
              <RefreshCw size={16} />
            </button>
            <button
              aria-label={dark ? "Switch to light mode" : "Switch to dark mode"}
              onClick={() => setDark(!dark)}
            >
              {dark ? <Sun size={17} /> : <Moon size={17} />}
            </button>
          </div>
        </header>
        <a className="skip-link" href="#main-content">
          Skip to content
        </a>
        <main id="main-content">
          <div className="page-title">
            <div>
              <h1>{page}</h1>
              <p>{descriptions[page]}</p>
            </div>
            {page !== "Documentation" && (
              <label className="dataset-picker">
                <span>
                  <Database size={13} /> Working dataset
                </span>
                <select
                  aria-label="Active dataset"
                  disabled={busy}
                  value={dataset}
                  onChange={(e) => {
                    setDataset(e.target.value);
                    setMining(null);
                    setOptimization(null);
                    setSampling(null);
                  }}
                >
                  <option value="">Choose a dataset</option>
                  {catalog.data?.datasets.map((d: any) => (
                    <option key={d.id} value={d.id}>
                      {d.name.startsWith("NASA")
                        ? "NASA · " +
                          (d.report.parsed_records || 0).toLocaleString() +
                          " requests"
                        : d.name.startsWith("BMS")
                          ? "BMS WebView · " +
                            d.report.total_sessions.toLocaleString() +
                            " sessions"
                          : d.name}{" "}
                      · {d.id.slice(0, 6)}
                    </option>
                  ))}
                </select>
              </label>
            )}
          </div>
          <ErrorBox error={error || catalog.error} />
          {job && (page !== "Documentation" || busy) && (
            <div className={"job " + (!busy ? "finished" : "")}>
              <div>
                <strong>{jobPage}</strong> · {job.message}{" "}
                {busy && <span>{Math.round(job.progress * 100)}%</span>}
                {job.error && <ErrorBox error={job.error} />}
              </div>
              {busy ? (
                <button
                  onClick={() =>
                    api("/jobs/" + job.id + "/cancel", {}).then(setJob)
                  }
                >
                  <Square size={13} /> Cancel
                </button>
              ) : (
                <button aria-label="Dismiss job" onClick={() => setJob(null)}>
                  Dismiss
                </button>
              )}
              <progress value={job.progress} max="1" />
            </div>
          )}
          <div className="page-content" key={page + dataset}>
            {page === "Datasets" ? (
              <Datasets
                catalog={catalog}
                selected={selected}
                run={run}
                busy={busy}
                refresh={() => setRevision((n) => n + 1)}
                selectDataset={(id: string) => {
                  setDataset(id);
                  setMining(null);
                  setOptimization(null);
                  setSampling(null);
                }}
              />
            ) : page === "Documentation" ? (
              <Documentation />
            ) : catalog.loading ? (
              <Loading />
            ) : !selected ? (
              <Empty
                title="Meet your data. Find your patterns."
                text="First, add a server log file. We’ll turn requests into browsing sessions, find pages visited together, and help you compare the algorithms behind the results."
                action={() => navigate("Datasets")}
                label="Add your first dataset"
              />
            ) : incompatible ? (
              <Empty
                title="This dataset is ready for pattern mining"
                text="BMS contains page transactions, so it can reveal page combinations and compare algorithms. Traffic timelines and navigation paths need an access log dataset such as NASA."
                action={() => navigate("Pattern Mining")}
                label="Explore page patterns"
              />
            ) : (
              <>
                {page === "Overview" && (
                  <Overview
                    dataset={dataset}
                    revision={revision}
                    selected={selected}
                    navigate={navigate}
                  />
                )}
                {page === "User Sessions" && <Sessions dataset={dataset} />}
                {page === "Pattern Mining" && (
                  <Mining
                    dataset={dataset}
                    run={run}
                    busy={busy}
                    result={mining}
                  />
                )}
                {page === "Association Rules" && (
                  <Rules mining={mining} navigate={navigate} />
                )}
                {page === "Navigation Graph" && (
                  <Navigation dataset={dataset} />
                )}
                {page === "Cache Optimizer" && (
                  <Optimizer
                    dataset={dataset}
                    run={run}
                    busy={busy}
                    result={optimization}
                  />
                )}
                {page === "Algorithm Lab" && (
                  <Lab
                    dataset={dataset}
                    run={run}
                    busy={busy}
                    revision={revision}
                    sampling={sampling}
                  />
                )}
              </>
            )}
          </div>
          <footer>
            <span>LogScope</span>
            <span>Local analysis · Reproducible results</span>
          </footer>
        </main>
      </div>
    </div>
  );
}
