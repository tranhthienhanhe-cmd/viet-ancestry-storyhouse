import { createFileRoute } from "@tanstack/react-router";

// The Gia Điển page (src/site/gia-dien.html) reads and saves its shared data here.
// Every action checks the caller's session and role itself.
export const Route = createFileRoute("/api/kdg")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        if (Number(request.headers.get("content-length") ?? 0) > 8_000_000)
          return Response.json({ ok: false, error: "Dữ liệu quá lớn." }, { status: 413 });
        const text = await request.text();
        if (text.length > 8_000_000) return Response.json({ ok: false, error: "Dữ liệu quá lớn." }, { status: 413 });
        let body: unknown;
        try {
          body = JSON.parse(text);
        } catch {
          return Response.json({ ok: false, error: "Yêu cầu không hợp lệ." }, { status: 400 });
        }
        if (typeof body !== "object" || body === null || Array.isArray(body))
          return Response.json({ ok: false, error: "Yêu cầu không hợp lệ." }, { status: 400 });
        const { fromPublishedSite } = await import("@/lib/kdg-upstream.server");
        const forwarded = await fromPublishedSite(request, "/api/kdg", text);
        if (forwarded) return forwarded;
        const { kdgAction } = await import("@/lib/kdg.server");
        // The visitor's network address, used only to slow down repeated wrong passwords.
        const address =
          request.headers.get("cf-connecting-ip") ??
          request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
          "unknown";
        const result = await kdgAction({ ...body }, address.slice(0, 60));
        return Response.json(result, {
          headers: { "cache-control": "no-store", "x-content-type-options": "nosniff", "referrer-policy": "same-origin" },
        });
      },
    },
  },
});
