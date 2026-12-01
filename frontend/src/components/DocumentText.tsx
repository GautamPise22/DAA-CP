import type { ReactNode } from "react";
import ArchitectureDiagram from "./ArchitectureDiagram";

export function documentHeadings(content: string) {
  const seen = new Map<string, number>();
  let fenced = false;
  return content.split("\n").flatMap((line) => {
    if (line.startsWith("```")) {
      fenced = !fenced;
      return [];
    }
    const match = !fenced && line.match(/^(#{1,3})\s+(.*)/);
    if (!match) return [];
    const text = match[2].replace(/[*`]/g, "");
    const base =
      text
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "") || "section";
    const count = seen.get(base) || 0;
    seen.set(base, count + 1);
    return [
      {
        text,
        level: match[1].length,
        id: "doc-" + base + (count ? "-" + count : ""),
      },
    ];
  });
}
function inline(text: string): ReactNode[] {
  return text
    .split(/(\*\*[^*]+\*\*|`[^`]+`|\[[^\]]+\]\(https?:\/\/[^)]+\))/g)
    .map((s, i) => {
      if (s.startsWith("**")) return <strong key={i}>{s.slice(2, -2)}</strong>;
      if (s.startsWith("`")) return <code key={i}>{s.slice(1, -1)}</code>;
      const link = s.match(/^\[([^\]]+)\]\((https?:\/\/[^)]+)\)$/);
      if (link)
        return (
          <a key={i} href={link[2]} target="_blank" rel="noreferrer">
            {link[1]}
          </a>
        );
      return s;
    });
}
/** Render the documentation's small Markdown subset as escaped React text. */
export default function DocumentText({
  content,
  architecture = false,
  hideTitle = false,
}: {
  content: string;
  architecture?: boolean;
  hideTitle?: boolean;
}) {
  const headings = documentHeadings(content);
  let headingIndex = 0;
  const lines = content.split("\n"),
    blocks: ReactNode[] = [];
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (!line.trim()) continue;
    if (line.startsWith("```")) {
      const language = line.slice(3).trim();
      const code = [];
      while (++i < lines.length && !lines[i].startsWith("```"))
        code.push(lines[i]);
      blocks.push(
        language === "mermaid" && architecture ? (
          <ArchitectureDiagram key={i} source={code.join("\n")} />
        ) : (
          <pre key={i}>
            <code>{code.join("\n")}</code>
          </pre>
        ),
      );
      continue;
    }
    const heading = line.match(/^(#{1,3})\s+(.*)/);
    if (heading) {
      const text = inline(heading[2]);
      const id = headings[headingIndex++].id;
      if (hideTitle && headingIndex === 1 && heading[1].length === 1) continue;
      blocks.push(
        heading[1].length === 1 ? (
          <h2 id={id} key={i}>
            {text}
          </h2>
        ) : heading[1].length === 2 ? (
          <h3 id={id} key={i}>
            {text}
          </h3>
        ) : (
          <h4 id={id} key={i}>
            {text}
          </h4>
        ),
      );
      continue;
    }
    if (line.startsWith("|")) {
      const rows = [];
      do {
        if (!/^\|[\s:|-]+\|\s*$/.test(lines[i]))
          rows.push(
            lines[i]
              .split("|")
              .slice(1, -1)
              .map((s) => s.trim()),
          );
        i++;
      } while (i < lines.length && lines[i].startsWith("|"));
      i--;
      blocks.push(
        <div className="table-scroll" key={i}>
          <table>
            <thead>
              <tr>
                {rows[0]?.map((v, j) => (
                  <th key={j}>{inline(v)}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.slice(1).map((r, k) => (
                <tr key={k}>
                  {r.map((v, j) => (
                    <td key={j}>{inline(v)}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>,
      );
      continue;
    }
    if (/^[-*]\s/.test(line)) {
      const items = [];
      do {
        items.push(lines[i].slice(2));
        i++;
      } while (i < lines.length && /^[-*]\s/.test(lines[i]));
      i--;
      blocks.push(
        <ul key={i}>
          {items.map((v, j) => (
            <li key={j}>{inline(v)}</li>
          ))}
        </ul>,
      );
      continue;
    }
    blocks.push(<p key={i}>{inline(line)}</p>);
  }
  return <>{blocks}</>;
}
