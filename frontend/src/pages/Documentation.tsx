import { useState } from "react";
import { useData } from "../hooks/useData";
import DocumentText from "../components/DocumentText";
import { ErrorBox, Loading } from "../components/Common";
export default function Documentation() {
  const [name, setName] = useState("ARCHITECTURE");
  const d = useData("/documentation/" + name);
  return (
    <>
      <div className="controls">
        <label>
          Document
          <select value={name} onChange={(e) => setName(e.target.value)}>
            {[
              "ARCHITECTURE",
              "ALGORITHMS",
              "SYLLABUS_MAPPING",
              "DATASETS",
              "EXPERIMENTS",
              "LIMITATIONS",
              "PROGRESS",
            ].map((n) => (
              <option key={n}>{n}</option>
            ))}
          </select>
        </label>
        <a href="/docs" className="button" target="_blank" rel="noreferrer">
          API reference
        </a>
      </div>
      <ErrorBox error={d.error} />
      {d.loading ? (
        <Loading />
      ) : (
        <article className="panel doc">
          <DocumentText content={d.data?.content || ""} />
        </article>
      )}
    </>
  );
}
