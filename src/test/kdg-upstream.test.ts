import { afterEach, describe, expect, it, vi } from "vitest";
import { fromPublishedSite } from "@/lib/kdg-upstream.server";

const login = (headers: Record<string, string> = {}) =>
  new Request("https://khoidoanhgia.vercel.app/api/kdg", { method: "POST", headers });

describe("Đăng nhập trên máy chủ ngoài Lovable", () => {
  afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });

  it("passes the sign-in to the published site when this host has no database key", async () => {
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "");
    const send = vi.fn(async () => Response.json({ ok: true, me: "QD-0001" }));
    vi.stubGlobal("fetch", send);
    const answer = await fromPublishedSite(login(), "/api/kdg", '{"action":"login"}');
    expect(await answer?.json()).toEqual({ ok: true, me: "QD-0001" });
    expect(send).toHaveBeenCalledWith(
      new URL("https://viet-ancestry-storyhouse.lovable.app/api/kdg"),
      expect.objectContaining({ method: "POST", body: '{"action":"login"}' }),
    );
  });

  it("does not forward when the key is present or the request was already forwarded", async () => {
    const send = vi.fn();
    vi.stubGlobal("fetch", send);
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "test");
    expect(await fromPublishedSite(login(), "/api/kdg", "{}")).toBeNull();
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "");
    expect(await fromPublishedSite(login({ "x-kdg-forwarded": "1" }), "/api/kdg", "{}")).toBeNull();
    expect(send).not.toHaveBeenCalled();
  });
});
