import { createFileRoute } from "@tanstack/react-router";

// Serves the pictures admins upload while editing the page.
export const Route = createFileRoute("/api/kdg-img/$name")({
  server: {
    handlers: {
      GET: async ({ request, params }) => {
        const { fromPublishedSite } = await import("@/lib/kdg-upstream.server");
        const forwarded = await fromPublishedSite(request, `/api/kdg-img/${encodeURIComponent(params.name)}`);
        if (forwarded) return forwarded;
        const { kdgImage } = await import("@/lib/kdg.server");
        return kdgImage(params.name);
      },
    },
  },
});
