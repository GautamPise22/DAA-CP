import { describe, it, expect, vi, afterEach } from "vitest";
import { api } from "./api";
afterEach(() => vi.unstubAllGlobals());
describe("backend client", () => {
  it("loads real backend payloads", async () => {
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValue({ ok: true, json: async () => ({ datasets: [] }) }),
    );
    expect(await api("/datasets")).toEqual({ datasets: [] });
  });
  it("surfaces consistent API errors", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: false,
        json: async () => ({ error: { message: "No dataset" } }),
      }),
    );
    await expect(api("/datasets")).rejects.toThrow("No dataset");
  });
  it("submits configured dataset selection", async () => {
    const fetcher = vi
      .fn()
      .mockResolvedValue({ ok: true, json: async () => ({ id: "job" }) });
    vi.stubGlobal("fetch", fetcher);
    await api("/mining/run", { dataset: "selected", min_support: 0.1 });
    expect(fetcher).toHaveBeenCalledWith(
      "/api/mining/run",
      expect.objectContaining({
        body: JSON.stringify({ dataset: "selected", min_support: 0.1 }),
      }),
    );
  });
});
