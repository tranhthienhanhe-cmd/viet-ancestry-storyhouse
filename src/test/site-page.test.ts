import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import { SITE_PAGES } from "@/lib/gia-dien-pages";
import { renderSitePage } from "@/lib/gia-dien.server";

import { siteCss } from "./site-css";

describe("trang Gia Điển", () => {
  it("mỗi địa chỉ có tiêu đề, mô tả và nội dung riêng", () => {
    expect(new Set(SITE_PAGES.map((p) => p.title)).size).toBe(SITE_PAGES.length);
    expect(new Set(SITE_PAGES.map((p) => p.description)).size).toBe(SITE_PAGES.length);
    for (const p of SITE_PAGES) {
      const html = renderSitePage(p, "https://example.test");
      expect(html).toContain(`<link rel="canonical" href="${p.path}" />`);
      expect(html).toContain(`<h1>${p.heading}</h1>`);
      expect(html).not.toContain("<!--kdg:head");
      expect(html).not.toContain("<!--kdg:main");
      expect(html.includes('id="khaiMon"')).toBe(p.path === "/");
    }
  });

  it("tệp kiểu dáng khớp với các lớp đang dùng (chạy `bun run build:site-css` nếu lỗi)", async () => {
    expect(readFileSync("src/site/tailwind.css", "utf8")).toBe(await siteCss());
  });

  it("video mở đầu lấy từ nơi lưu media, không từ máy chủ Vercel", () => {
    const home = SITE_PAGES.find((p) => p.path === "/");
    if (!home) throw new Error("Thiếu trang chủ");
    const html = renderSitePage(home, "https://khoidoanhgia.vercel.app");
    const sources = [...html.matchAll(/data-(?:ngang|doc)="([^"]+)"/g)];
    expect(sources).toHaveLength(2);
    for (const source of sources) {
      const url = new URL(source[1] ?? "");
      expect(url.origin).toBe("https://viet-ancestry-storyhouse.lovable.app");
      expect(url.pathname).toMatch(/^\/__l5e\/assets-v1\/[^/]+\/khai-mon-(ngang|doc)\.mp4$/);
    }
  });
});
