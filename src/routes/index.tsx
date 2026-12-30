import { createFileRoute, redirect } from "@tanstack/react-router";

const TITLE = "KHỞI DOANH GIA ĐIỂN — 啓盈家 · 家典";
const DESCRIPTION =
  "Gia điển của Khởi Doanh Gia theo phong cách cổ phong: chức vị, danh lục thành viên, gia quy, đại sự ký, văn thư và thông báo.";

// The whole site is the original single-file page in public/gia-dien.html,
// so the home address sends every visitor straight to it.
export const Route = createFileRoute("/")({
  beforeLoad: () => {
    throw redirect({ href: "/gia-dien.html" });
  },
  head: () => ({
    meta: [
      { title: TITLE },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: TITLE },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

function Index() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-background p-6">
      <a href="/gia-dien.html" className="text-foreground underline">
        {TITLE}
      </a>
    </main>
  );
}
