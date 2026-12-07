const BASE_ALLOWED_ORIGINS = [
  "https://www.shilot.xyz",
  "https://shilot.xyz",
  "https://minilit-freelance-25ps.vercel.app",
  "https://dzektomas059-ctrl.github.io",
]

const DEV_ORIGINS = [
  "http://localhost:3000",
  "http://127.0.0.1:3000",
  "http://localhost:8766",
  "http://127.0.0.1:8766",
]

function getAllowedOrigins(): string[] {
  const allowDev =
    typeof Deno !== "undefined" &&
    (Deno.env.get("ALLOW_LOCALHOST_CORS") === "true" ||
      Deno.env.get("ENVIRONMENT") === "development")
  return allowDev ? [...BASE_ALLOWED_ORIGINS, ...DEV_ORIGINS] : BASE_ALLOWED_ORIGINS
}

export function corsHeaders(reqOrigin?: string | null): Record<string, string> {
  const allowed = getAllowedOrigins()
  const origin = reqOrigin && allowed.includes(reqOrigin) ? reqOrigin : allowed[0]
  return {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, idempotency-key",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Max-Age": "86400",
    "Vary": "Origin",
  }
}

export function handleCors(req: Request): Response | null {
  if (req.method === "OPTIONS") {
    const origin = req.headers.get("origin")
    return new Response(null, { headers: corsHeaders(origin) })
  }
  return null
}

export function getOrigin(req: Request): string | null {
  return req.headers.get("origin")
}
