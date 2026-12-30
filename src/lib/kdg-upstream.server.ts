// Hosts outside Lovable (the Vercel copy) do not hold the database key, so they
// pass shared-data requests on to the published Lovable site, which does.
import { MEDIA_ORIGIN } from "./gia-dien-origin";

const FORWARDED = "x-kdg-forwarded";

/** The published site's answer, or null when this host can reach the database itself. */
export async function fromPublishedSite(request: Request, path: string, body?: string): Promise<Response | null> {
  // An already forwarded request is never sent on again, so two hosts cannot call each other forever.
  if (request.headers.has(FORWARDED)) return null;
  // On Vercel always forward, even when someone filled in a key there: only Lovable hosting holds the real one.
  const onVercel = Boolean(process.env["VERCEL"]) || new URL(request.url).hostname.endsWith(".vercel.app");
  if (process.env["SUPABASE_SERVICE_ROLE_KEY"] && !onVercel) return null;
  const headers = new Headers({ [FORWARDED]: "1" });
  if (body !== undefined) headers.set("content-type", "application/json");
  try {
    const answer = await fetch(new URL(path, MEDIA_ORIGIN), {
      method: request.method,
      headers,
      ...(body === undefined ? {} : { body }),
    });
    const out = new Headers({ "x-content-type-options": "nosniff", "referrer-policy": "same-origin" });
    for (const name of ["content-type", "cache-control", "content-security-policy"]) {
      const value = answer.headers.get(name);
      if (value) out.set(name, value);
    }
    return new Response(answer.body, { status: answer.status, headers: out });
  } catch (error) {
    console.error("kdg published site unreachable", error);
    return Response.json({ ok: false, error: "Chưa kết nối được máy chủ, xin thử lại sau." }, { status: 502 });
  }
}
