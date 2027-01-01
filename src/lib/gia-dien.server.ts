import { MEDIA_ORIGIN } from "./gia-dien-origin";
import openingVideo from "../assets/khai-mon-moi.mp4.asset.json";
import openingPoster from "../assets/khai-mon-moi-ro.webp.asset.json";
import openingCover from "../assets/bia-khai-mon-ro.jpg.asset.json";
import page from "../site/gia-dien.html?raw";
import css from "../site/tailwind.css?raw";
import { HOME, SITE_NAME, SITE_PAGES, type SitePage } from "./gia-dien-pages";


const esc = (s: string) =>
  s.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
const inScript = (value: unknown) => JSON.stringify(value).replaceAll("<", "\\u003c");

function head(p: SitePage): string {
  const image = new URL(openingCover.url, MEDIA_ORIGIN).href;
  const views = Object.fromEntries(SITE_PAGES.map((x) => [x.view, { path: x.path, title: x.title }]));
  const site = { "@context": "https://schema.org", "@type": "WebSite", name: SITE_NAME, inLanguage: "vi" };
  return `<title>${esc(p.title)}</title>
  <meta name="description" content="${esc(p.description)}" />
  <link rel="canonical" href="${p.path}" />
  <link rel="icon" href="/favicon.ico" sizes="48x48" />
  <link rel="icon" href="/favicon.svg" type="image/svg+xml" />
  <link rel="icon" href="/favicon.png" type="image/png" sizes="192x192" />
  <link rel="apple-touch-icon" href="/apple-touch-icon.png" />
  <meta property="og:site_name" content="${SITE_NAME}" />
  <meta property="og:locale" content="vi_VN" />
  <meta property="og:type" content="website" />
  <meta property="og:title" content="${esc(p.title)}" />
  <meta property="og:description" content="${esc(p.description)}" />
  <meta property="og:image" content="${esc(image)}" />
  <meta property="og:image:width" content="1200" />
  <meta property="og:image:height" content="630" />
  <meta property="og:image:type" content="image/jpeg" />
  <meta property="og:image:alt" content="Khung hình phố cổ trong video mở đầu Khởi Doanh Gia" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:image" content="${esc(image)}" />
  ${p.path === HOME.path ? `<script type="application/ld+json">${inScript(site)}</script>` : ""}
  <script>window.kdgPages = ${inScript(views)};</script>`;
}

function main(p: SitePage): string {
  const links = SITE_PAGES.filter((x) => x !== p).map((x) => `<li><a href="${x.path}">${esc(x.heading)}</a></li>`);
  return `<section class="px-6 py-12"><h1>${esc(p.heading)}</h1>${p.text.map((t) => `<p>${esc(t)}</p>`).join("")}<ul>${links.join("")}</ul></section>`;
}

/** The site's page with the head and opening text of one address; the page's script then draws the full view. */
export function renderSitePage(p: SitePage, origin: string): string {
  const mediaOrigin = new URL(MEDIA_ORIGIN, origin).origin;
  // Only the home address opens with the video; a link to an inner page goes straight there.
  const body =
    p === HOME
      ? page
          .replace("KHAI_MON_NGANG", new URL(openingVideo.url, mediaOrigin).href)
          .replace("KHAI_MON_DOC", new URL(openingVideo.url, mediaOrigin).href)
          .replace("KHAI_MON_POSTER", new URL(openingPoster.url, mediaOrigin).href)
      : page.replace(/<!--kdg:open-->[\s\S]*<!--\/kdg:open-->/, "");
  return body
    .replace("<!--kdg:head-->", () => head(p))
    .replace('<style id="kdg-tailwind"></style>', () => `<style id="kdg-tailwind">${css}</style>`)
    .replace("<!--kdg:main-->", () => main(p));
}

export function sitePageResponse(p: SitePage, request: Request): Response {
  const url = new URL(request.url);
  const forwarded = url.hostname === "localhost" ? request.headers.get("x-forwarded-host") : null;
  return new Response(renderSitePage(p, forwarded ? `https://${forwarded}` : url.origin), {
    headers: { "content-type": "text/html; charset=utf-8", "cache-control": "public, max-age=0, must-revalidate" },
  });
}
