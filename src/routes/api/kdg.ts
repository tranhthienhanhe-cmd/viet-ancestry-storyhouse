import { createFileRoute } from "@tanstack/react-router";

// The Gia Điển page (public/gia-dien.html) reads and saves its shared data here.
// Every action checks the caller's session and role itself.
export const Route = createFileRoute("/api/kdg")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const text = await request.text();
        if (text.length > 8_000_000) return Response.json({ ok: false, error: "Dữ liệu quá lớn." });
        let body: unknown;
        try {
          body = JSON.parse(text);
        } catch {
          return Response.json({ ok: false, error: "Yêu cầu không hợp lệ." }, { status: 400 });
        }
        if (typeof body !== "object" || body === null || Array.isArray(body))
          return Response.json({ ok: false, error: "Yêu cầu không hợp lệ." }, { status: 400 });
        const { kdgAction } = await import("@/lib/kdg.server");
        const result = await kdgAction({ ...body });
        return Response.json(result, { headers: { "cache-control": "no-store" } });
      },
    },
  },
});
