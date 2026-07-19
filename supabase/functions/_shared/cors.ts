const ALLOWED_ORIGINS = [
  "https://www.shilot.xyz",
  "https://shilot.xyz",
  "https://minilit-freelance-25ps.vercel.app",
  "https://dzektomas059-ctrl.github.io",
]

export function corsHeaders(reqOrigin?: string | null): Record<string, string> {
  const origin = reqOrigin && ALLOWED_ORIGINS.includes(reqOrigin) ? reqOrigin : ALLOWED_ORIGINS[0]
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
