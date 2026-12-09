// Forwards /api/* to the FastAPI backend. BACKEND_URL is read at runtime,
// so the same container image works in every environment.
import { NextRequest } from "next/server";

export const dynamic = "force-dynamic";

const ALLOWED = new Set(["config", "trends", "generate-outfit", "analyze-item", "events", "analytics/summary", "visualize-outfit", "look-photos"]);

// On Cloud Run the backend is private: fetch a Google-signed identity token for it
// from the metadata server. Locally (no K_SERVICE) no token is needed.
let tokenCache: { value: string; exp: number } | null = null;
async function identityToken(audience: string): Promise<string | null> {
  if (!process.env.K_SERVICE) return null;
  if (tokenCache && tokenCache.exp > Date.now()) return tokenCache.value;
  const res = await fetch(
    `http://metadata.google.internal/computeMetadata/v1/instance/service-accounts/default/identity?audience=${encodeURIComponent(audience)}`,
    { headers: { "Metadata-Flavor": "Google" }, cache: "no-store" }
  );
  if (!res.ok) return null;
  tokenCache = { value: await res.text(), exp: Date.now() + 45 * 60 * 1000 };
  return tokenCache.value;
}

// The visitor's IP as appended by Google's load balancer (last X-Forwarded-For entry).
function clientIp(req: NextRequest) {
  const parts = (req.headers.get("x-forwarded-for") || "").split(",").map((p) => p.trim()).filter(Boolean);
  return parts[parts.length - 1] || "";
}

async function forward(req: NextRequest, ctx: { params: Promise<{ path: string[] }> }) {
  const { path } = await ctx.params;
  const target = path.join("/");
  if (!ALLOWED.has(target)) {
    return Response.json({ detail: "Not found" }, { status: 404 });
  }
  const backend = process.env.BACKEND_URL || "http://127.0.0.1:8000";
  const url = `${backend.replace(/\/$/, "")}/${target}${req.nextUrl.search}`;

  const headers: Record<string, string> = {};
  const ct = req.headers.get("content-type");
  if (ct) headers["content-type"] = ct;
  const ip = clientIp(req);
  if (ip) headers["x-client-ip"] = ip;

  try {
    const token = await identityToken(backend.replace(/\/$/, ""));
    if (token) headers["authorization"] = `Bearer ${token}`;
    const res = await fetch(url, {
      method: req.method,
      headers,
      body: req.method === "GET" ? undefined : await req.arrayBuffer(),
      cache: "no-store",
    });
    const body = res.status === 204 ? null : await res.arrayBuffer();
    return new Response(body, {
      status: res.status,
      headers: { "content-type": res.headers.get("content-type") || "application/json" },
    });
  } catch {
    return Response.json({ detail: "The StyleAI server is not reachable right now." }, { status: 502 });
  }
}

export { forward as GET, forward as POST };
