import { createFileRoute } from "@tanstack/react-router";

import { PETITIONS } from "@/lib/gia-dien-pages";

export const Route = createFileRoute("/van-thu")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const { sitePageResponse } = await import("@/lib/gia-dien.server");
        return sitePageResponse(PETITIONS, request);
      },
    },
  },
});
