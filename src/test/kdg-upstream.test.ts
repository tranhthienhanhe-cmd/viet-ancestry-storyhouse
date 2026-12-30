import { afterEach, describe, expect, it, vi } from "vitest";
import { fromPublishedSite } from "@/lib/kdg-upstream.server";

const login = (headers: Record<string, string> = {}, host = "khoidoanhgia.vercel.app") =>
  new Request(`https://${host}/api/kdg`, { method: "POST", headers });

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

  it("still passes the sign-in on when a wrong key was filled in on Vercel", async () => {
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "wrong");
    vi.stubGlobal("fetch", vi.fn(async () => Response.json({ ok: true })));
    expect(await (await fromPublishedSite(login(), "/api/kdg", "{}"))?.json()).toEqual({ ok: true });
  });

  it("does not forward when the key is present or the request was already forwarded", async () => {
    const send = vi.fn();
    vi.stubGlobal("fetch", send);
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "test");
    vi.stubEnv("VERCEL", "");
    expect(await fromPublishedSite(login({}, "viet-ancestry-storyhouse.lovable.app"), "/api/kdg", "{}")).toBeNull();
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "");
    expect(await fromPublishedSite(login({ "x-kdg-forwarded": "1" }), "/api/kdg", "{}")).toBeNull();
    expect(send).not.toHaveBeenCalled();
  });
});
