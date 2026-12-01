import { useEffect, useMemo, useState } from "react";
import { BookOpen, Search, ExternalLink, FileText } from "lucide-react";
import { useData } from "../hooks/useData";
import DocumentText, { documentHeadings } from "../components/DocumentText";
import { ErrorBox, Loading } from "../components/Common";

const documents = [
  {
    id: "ARCHITECTURE",
    title: "System architecture",
    group: "Start here",
    description:
      "Follow the data from raw logs to the dashboard, and understand the boundaries between components.",
  },
  {
    id: "DATASETS",
    title: "Datasets & preparation",
    group: "Start here",
    description:
      "Understand the source data, cleaning choices and session preparation.",
  },
  {
    id: "ALGORITHMS",
    title: "Algorithm guide",
    group: "Methods & evidence",
    description:
      "Explore the implementations, complexity and tradeoffs behind each strategy.",
  },
  {
    id: "EXPERIMENTS",
    title: "Experiments & results",
    group: "Methods & evidence",
    description:
      "Reproduce experiments and interpret the evidence with its measurement limits.",
  },
  {
    id: "SYLLABUS_MAPPING",
    title: "Course mapping",
    group: "Project notes",
    description:
      "Connect the project’s algorithms and experiments to the DAA syllabus.",
  },
  {
    id: "LIMITATIONS",
    title: "Known limitations",
    group: "Project notes",
    description:
      "Read the current constraints before drawing conclusions from results.",
  },
  {
    id: "PROGRESS",
    title: "Development log",
    group: "Project notes",
    description: "Review implementation milestones and recorded validation.",
  },
];
export default function Documentation() {
  const [name, setName] = useState("ARCHITECTURE");
  const [query, setQuery] = useState("");
  const [active, setActive] = useState("");
  const d = useData("/documentation/" + name);
  const content = d.data?.content || "";
  const current = documents.find((doc) => doc.id === name)!;
  const headings = useMemo(() => documentHeadings(content), [content]);
  const sections = headings.filter((heading) => heading.level > 1);
  const filtered = documents.filter((doc) =>
    `${doc.title} ${doc.description} ${doc.group}`
      .toLowerCase()
      .includes(query.toLowerCase().trim()),
  );
  useEffect(() => {
    setActive("");
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries.find((entry) => entry.isIntersecting);
        if (visible) setActive(visible.target.id);
      },
      { rootMargin: "-10% 0px -65% 0px" },
    );
    headings.forEach(({ id }) => {
      const node = document.getElementById(id);
      if (node) observer.observe(node);
    });
    return () => observer.disconnect();
  }, [headings]);
  function selectDocument(id: string) {
    setName(id);
    window.scrollTo({ top: 0, behavior: "instant" });
  }
  return (
    <div className="documentation-layout">
      <aside className="docs-library" aria-label="Documentation library">
        <div className="docs-library-title">
          <BookOpen size={18} />
          <strong>Project handbook</strong>
        </div>
        <label className="docs-search">
          <Search size={16} aria-hidden="true" />
          <input
            aria-label="Find a documentation topic"
            placeholder="Find a topic…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </label>
        <nav aria-label="Documentation topics">
          {["Start here", "Methods & evidence", "Project notes"].map(
            (group) => {
              const items = filtered.filter((doc) => doc.group === group);
              return items.length ? (
                <div className="docs-topic-group" key={group}>
                  <p>{group}</p>
                  {items.map((doc) => (
                    <button
                      key={doc.id}
                      aria-current={doc.id === name ? "page" : undefined}
                      onClick={() => selectDocument(doc.id)}
                    >
                      <FileText size={16} aria-hidden="true" />
                      {doc.title}
                    </button>
                  ))}
                </div>
              ) : null;
            },
          )}
          {!filtered.length && (
            <p className="docs-no-results">
              No topics found. Try “data” or “algorithms”.
            </p>
          )}
        </nav>
        <a
          className="docs-api-link"
          href="/docs"
          target="_blank"
          rel="noreferrer"
        >
          API reference <ExternalLink size={14} />
          <span>Endpoints & interactive requests</span>
        </a>
      </aside>
      <div className="docs-reader-column">
        <div className="docs-reading-header">
          <span>{current.group}</span>
          <span>
            {content
              ? `~${Math.max(1, Math.ceil(content.split(/\s+/).length / 220))} min read`
              : "Loading document"}
          </span>
        </div>
        <div className="docs-document-title">
          <h2>{current.title}</h2>
          <p>{current.description}</p>
        </div>
        <details className="docs-mobile-contents">
          <summary>On this page</summary>
          {sections.map((h) => (
            <a key={h.id} href={"#" + h.id}>
              {h.text}
            </a>
          ))}
        </details>
        <ErrorBox error={d.error} />
        {d.loading || (!d.data && !d.error) ? (
          <Loading />
        ) : (
          !d.error && (
            <article className="doc docs-article" aria-label={current.title}>
              <DocumentText
                content={content}
                hideTitle
                architecture={name === "ARCHITECTURE"}
              />
            </article>
          )
        )}
        {!d.loading && !d.error && (
          <div className="docs-reader-footer">
            <BookOpen size={16} />
            <span>
              Source: docs/{name}.md · Stored locally with the project
            </span>
          </div>
        )}
      </div>
      <aside className="docs-contents" aria-label="On this page">
        <p>On this page</p>
        <nav>
          {sections.map((h) => (
            <a
              className={h.level === 3 ? "nested" : ""}
              aria-current={active === h.id ? "location" : undefined}
              key={h.id}
              href={"#" + h.id}
            >
              {h.text}
            </a>
          ))}
        </nav>
        <div className="docs-local-note">
          Local by design
          <p>
            The handbook is available without an account or internet connection.
          </p>
        </div>
      </aside>
    </div>
  );
}
