import { createFileRoute } from "@tanstack/react-router";

import { ROSTER } from "@/lib/gia-dien-pages";

export const Route = createFileRoute("/danh-luc")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const { sitePageResponse } = await import("@/lib/gia-dien.server");
        return sitePageResponse(ROSTER, request);
      },
    },
  },
});
