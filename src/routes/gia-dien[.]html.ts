import { createFileRoute } from "@tanstack/react-router";

// The site's former address; the browser keeps any #page after the redirect.
export const Route = createFileRoute("/gia-dien.html")({
  server: {
    handlers: {
      GET: () => new Response(null, { status: 301, headers: { location: "/", "cache-control": "public, max-age=3600" } }),
    },
  },
});
