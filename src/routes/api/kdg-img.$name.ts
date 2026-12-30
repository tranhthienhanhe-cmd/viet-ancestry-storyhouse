import { createFileRoute } from "@tanstack/react-router";

// Serves the pictures admins upload while editing the page.
export const Route = createFileRoute("/api/kdg-img/$name")({
  server: {
    handlers: {
      GET: async ({ params }) => {
        const { kdgImage } = await import("@/lib/kdg.server");
        return kdgImage(params.name);
      },
    },
  },
});
