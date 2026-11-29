import { describe, it, expect } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import DocumentText from "./DocumentText";
describe("readable project documentation", () => {
  it("renders headings, lists and code blocks", () => {
    const html = renderToStaticMarkup(
      <DocumentText
        content={
          "# Algorithms\n\n## ECLAT\n- Intersect sessions\n```python\nx = 1\n```"
        }
      />,
    );
    expect(html).toContain("<h2>Algorithms</h2>");
    expect(html).toContain("<h3>ECLAT</h3>");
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
});
