import { createFileRoute } from "@tanstack/react-router";

import { EVENTS } from "@/lib/gia-dien-pages";

export const Route = createFileRoute("/gia-mon-le")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const { sitePageResponse } = await import("@/lib/gia-dien.server");
        return sitePageResponse(EVENTS, request);
      },
    },
  },
});
