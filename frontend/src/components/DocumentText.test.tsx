import { describe, it, expect } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import DocumentText, { documentHeadings } from "./DocumentText";
describe("readable project documentation", () => {
  it("renders headings, lists and code blocks", () => {
    const html = renderToStaticMarkup(
      <DocumentText
        content={
          "# Algorithms\n\n## ECLAT\n- Intersect sessions\n```python\nx = 1\n```"
        }
      />,
    );
    expect(html).toContain('<h2 id="doc-algorithms">Algorithms</h2>');
    expect(html).toContain('<h3 id="doc-eclat">ECLAT</h3>');
    expect(html).toContain("<li>Intersect sessions</li>");
    expect(html).toContain("x = 1");
  });
  it("keeps HTML and unsafe link schemes as escaped text", () => {
    const html = renderToStaticMarkup(
      <DocumentText
        content={"<script>alert(1)</script>\n[unsafe](javascript:alert(1))"}
      />,
    );
    expect(html).not.toContain("<script>");
    expect(html).not.toContain('href="javascript:');
  });
  it("uses unique section anchors and ignores code-fenced headings", () => {
    const content =
      "# Guide\n## Results\n```python\n## Hidden\n```\n## Results";
    const headings = documentHeadings(content);
    expect(headings.map((h) => h.id)).toEqual([
      "doc-guide",
      "doc-results",
      "doc-results-1",
    ]);
    const html = renderToStaticMarkup(<DocumentText content={content} />);
    headings.forEach((h) => expect(html).toContain(`id="${h.id}"`));
  });
  it("summarizes architecture while preserving the full definition", () => {
    const html = renderToStaticMarkup(
      <DocumentText
        architecture
        content={"```mermaid\nflowchart TD\nRaw --> Parser\n```"}
      />,
    );
    expect(html).toContain("From logs to insight");
    expect(html).toContain("including HTTP errors");
    expect(html).toContain("<details>");
    expect(html).toContain("Raw --&gt; Parser");
  });
});
