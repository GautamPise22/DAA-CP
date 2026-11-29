import { describe, it, expect } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { Empty, ErrorBox, Loading, Table } from "./Common";
import { RunButton } from "./Controls";
describe("data states", () => {
  it("explains empty datasets", () =>
    expect(renderToStaticMarkup(<Empty />)).toContain(
      "Select a processed dataset",
    ));
  it("announces loading", () =>
    expect(renderToStaticMarkup(<Loading />)).toContain('role="status"'));
  it("escapes untrusted log text", () => {
    const html = renderToStaticMarkup(
      <Table rows={[{ endpoint: "<script>danger</script>" }]} />,
    );
    expect(html).toContain("&lt;script&gt;");
    expect(html).not.toContain("<script>danger");
  });
  it("announces errors", () =>
    expect(renderToStaticMarkup(<ErrorBox error="Invalid file" />)).toContain(
      'role="alert"',
    ));
  it("disables duplicate job submission", () =>
    expect(
      renderToStaticMarkup(<RunButton busy onClick={() => {}} />),
    ).toContain("disabled"));
});

describe("readable analytical results", () => {
  it("shows support as a percentage and runtime as milliseconds", () => {
    const html = renderToStaticMarkup(
      <Table rows={[{ support: 0.125, elapsed_ns: 2500000 }]} />,
    );
    expect(html).toContain("12.5%");
    expect(html).toContain("Runtime (ms)");
    expect(html).toContain("2.5");
  });
  it("provides an action for a missing prerequisite", () => {
    const html = renderToStaticMarkup(
      <Empty action={() => {}} label="Import logs" />,
    );
    expect(html).toContain("Import logs");
  });
});

describe("HTTP response colour semantics", () => {
  it("maps success, client errors, and server errors to distinct labelled states", () => {
    const html = renderToStaticMarkup(
      <Table rows={[{ status: 200 }, { status: 404 }, { status: 500 }]} />,
    );
    expect(html).toContain("status-pill success");
    expect(html).toContain("status-pill neutral");
    expect(html).toContain("status-pill danger");
  });
});
