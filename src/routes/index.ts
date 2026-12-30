import { createFileRoute } from "@tanstack/react-router";

import { HOME } from "@/lib/gia-dien-pages";

export const Route = createFileRoute("/")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const { sitePageResponse } = await import("@/lib/gia-dien.server");
        return sitePageResponse(HOME, request);
      },
    },
  },
});
