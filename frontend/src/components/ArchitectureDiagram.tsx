import {
  Database,
  FileText,
  Filter,
  Layers,
  Monitor,
  Users,
} from "lucide-react";

/** A reading-friendly summary of the pipeline in ARCHITECTURE.md. */
export default function ArchitectureDiagram({ source }: { source: string }) {
  const stages = [
    {
      icon: FileText,
      title: "Read & clean",
      detail: "Stream raw access logs through the parser.",
    },
    {
      icon: Database,
      title: "Keep valid records",
      detail: "Parquet → DuckDB analytics, including HTTP errors.",
    },
    {
      icon: Filter,
      title: "Prepare behaviour",
      detail: "Successful, non-static requests → custom sorting.",
    },
    {
      icon: Users,
      title: "Build sessions",
      detail: "Ordered visits for transitions; unique page sets for mining.",
    },
    {
      icon: Layers,
      title: "Run algorithms",
      detail: "Patterns, rules, coverage, sampling and separate benchmarks.",
    },
    {
      icon: Monitor,
      title: "Explore results",
      detail: "FastAPI serves the local React dashboard.",
    },
  ];
  return (
    <figure className="architecture-figure">
      <figcaption>
        <strong>From logs to insight</strong>
        <span>Pipeline overview · detailed connections below</span>
      </figcaption>
      <ol className="architecture-stages">
        {stages.map(({ icon: Icon, title, detail }) => (
          <li key={title}>
            <span className="stage-icon">
              <Icon size={19} aria-hidden="true" />
            </span>
            <div>
              <strong>{title}</strong>
              <p>{detail}</p>
            </div>
          </li>
        ))}
      </ol>
      <p className="pipeline-note">
        Two paths, one source: general analytics keeps all valid records.
        Behaviour analysis uses successful, non-static requests.
      </p>
      <details>
        <summary>View full architecture definition</summary>
        <pre>
          <code>{source}</code>
        </pre>
      </details>
    </figure>
  );
}
