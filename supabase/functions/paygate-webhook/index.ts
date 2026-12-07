import { serve } from "https://deno.land/std@0.177.0/http/server.ts"
import { createClient } from "https://esm.sh/@supabase/supabase-js@2"
import { constantTimeEqual, parsePayGateWebhookParams } from "../_shared/paygate.ts"

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")
const PAYGATE_MIN_CONFIRMATIONS = Number(Deno.env.get("PAYGATE_MIN_CONFIRMATIONS") || "1")
const PAYGATE_AMOUNT_TOLERANCE = Number(Deno.env.get("PAYGATE_AMOUNT_TOLERANCE") || "0.01")
const PAYGATE_PUBLIC_KEY = Deno.env.get("PAYGATE_PUBLIC_KEY") || ""
const PAYGATE_KEY_ID = Deno.env.get("PAYGATE_KEY_ID") || ""
const PAYGATE_REQUIRE_SIGNATURE = Deno.env.get("PAYGATE_REQUIRE_SIGNATURE") === "true"

if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
  throw new Error("Missing required environment variables")
}

function decodeBase64Bytes(b64: string): Uint8Array {
  const clean = b64.replace(/-----[^-]+-----/g, "").replace(/\s+/g, "")
  const bin = atob(clean)
  const out = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i)
  return out
}

function decodeSignatureBytes(sigHeader: string): Uint8Array | null {
  const raw = sigHeader.trim()
  if (!raw) return null
  if (/^[0-9a-f]+$/i.test(raw) && raw.length % 2 === 0) {
    const out = new Uint8Array(raw.length / 2)
    for (let i = 0; i < raw.length; i += 2) out[i / 2] = parseInt(raw.slice(i, i + 2), 16)
    return out
  }
  try {
    return decodeBase64Bytes(raw)
  } catch {
    return null
  }
}

async function verifyPayGateRsaSignature(payloadStr: string, sigHeader: string, pemKey: string): Promise<boolean> {
  try {
    const sigBytes = decodeSignatureBytes(sigHeader)
    if (!sigBytes) return false
    const keyBytes = decodeBase64Bytes(pemKey)
    const cryptoKey = await crypto.subtle.importKey(
      "spki",
      keyBytes,
      { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
      false,
      ["verify"],
    )
    const dataBytes = new TextEncoder().encode(payloadStr)
    return await crypto.subtle.verify({ name: "RSASSA-PKCS1-v1_5" }, cryptoKey, sigBytes, dataBytes)
  } catch {
    return false
  }
}

serve(async (req) => {
  if (req.method !== "GET" && req.method !== "POST") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), {
      status: 405, headers: { "Content-Type": "application/json" },
    })
  }

  try {
    const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY)
    const url = new URL(req.url)
    const queryPaymentId = url.searchParams.get("payment_id") || ""

    let rawBody = ""
    let params: Record<string, unknown> = {}
    if (req.method === "POST") {
      rawBody = await req.text()
      const ct = (req.headers.get("content-type") || "").toLowerCase()
      if (ct.includes("application/x-www-form-urlencoded")) {
        const sp = new URLSearchParams(rawBody)
        for (const [k, v] of sp) params[k] = v
      } else {
        try {
          const body = JSON.parse(rawBody || "{}")
          if (!body || typeof body !== "object" || Array.isArray(body)) {
            return new Response(JSON.stringify({ error: "Invalid JSON payload" }), {
              status: 400, headers: { "Content-Type": "application/json" },
            })
          }
          params = body as Record<string, unknown>
        } catch {
          return new Response(JSON.stringify({ error: "Malformed JSON payload" }), {
            status: 400, headers: { "Content-Type": "application/json" },
          })
        }
      }
      // Merge query params as fallback if missing from body
      for (const [k, v] of url.searchParams) {
        if (params[k] === undefined) params[k] = v
      }
    } else {
      for (const [k, v] of url.searchParams) params[k] = v
    }

    // Optional RSA signature check (X-PayGate-Signature / X-PayGate-Key-Id)
    const sigHeader = req.headers.get("x-paygate-signature") || ""
    const keyIdHeader = req.headers.get("x-paygate-key-id") || ""
    if (PAYGATE_KEY_ID && keyIdHeader && !constantTimeEqual(keyIdHeader, PAYGATE_KEY_ID)) {
      console.error("paygate-webhook: key_id mismatch", keyIdHeader)
      return new Response(JSON.stringify({ error: "Invalid webhook key" }), {
        status: 403, headers: { "Content-Type": "application/json" },
      })
    }
    if (PAYGATE_PUBLIC_KEY && (sigHeader || PAYGATE_REQUIRE_SIGNATURE)) {
      if (!sigHeader) {
        console.error("paygate-webhook: missing X-PayGate-Signature")
        return new Response(JSON.stringify({ error: "Missing signature" }), {
          status: 403, headers: { "Content-Type": "application/json" },
        })
      }
      const signedContent = req.method === "POST" ? rawBody : url.search.replace(/^\?/, "")
      const validSig = await verifyPayGateRsaSignature(signedContent, sigHeader, PAYGATE_PUBLIC_KEY)
      if (!validSig) {
        console.error("paygate-webhook: invalid RSA signature")
        return new Response(JSON.stringify({ error: "Invalid signature" }), {
          status: 403, headers: { "Content-Type": "application/json" },
        })
      }
    }

    const parsed = parsePayGateWebhookParams(params, queryPaymentId)

    // Sanitised log: never log ipn_token or raw payload
    const safeLog = {
      payment_id: parsed.paymentId || "",
      address_in: parsed.addressIn,
      txid: parsed.txid ? parsed.txid.substring(0, 12) + "…" : "",
      value: parsed.rawValue,
      status: parsed.pgStatus,
      effectiveStatus: parsed.effectiveStatus,
      coin: parsed.coin,
      network: parsed.network,
      confirmations: parsed.confirmations,
    }
    console.log("paygate-webhook: incoming", JSON.stringify(safeLog))

    if (!parsed.addressIn && !parsed.paymentId) {
      return new Response(JSON.stringify({ error: "Missing address_in or payment_id" }), {
        status: 400, headers: { "Content-Type": "application/json" },
      })
    }

    let query = supabase
      .from("paygate_payments")
      .select("id, order_id, user_id, amount, quoted_usdc_amount, source_amount, status, payin_address, type, ipn_token, coin, network")

    if (parsed.paymentId) {
      query = query.eq("id", parsed.paymentId)
    } else {
      query = query.eq("payin_address", parsed.addressIn)
    }

    const { data: payment, error: lookupError } = await query.maybeSingle()

    if (lookupError || !payment) {
      console.error("paygate-webhook: payment not found", parsed.paymentId || parsed.addressIn)
      return new Response(JSON.stringify({ error: "Payment not found" }), {
        status: 404, headers: { "Content-Type": "application/json" },
      })
    }

    if (parsed.addressIn && payment.payin_address && payment.payin_address !== parsed.addressIn) {
      console.error("paygate-webhook: address_in mismatch for payment", payment.id)
      return new Response(JSON.stringify({ error: "Address mismatch" }), {
        status: 403, headers: { "Content-Type": "application/json" },
      })
    }

    // P0-1a: ipn_token presence in request
    if (!parsed.ipnToken) {
      console.error("paygate-webhook: missing ipn_token for payment", payment.id)
      return new Response(JSON.stringify({ error: "Invalid webhook" }), {
        status: 403, headers: { "Content-Type": "application/json" },
      })
    }

    // P0-1b: ipn_token presence in payment record
    if (!payment.ipn_token) {
      console.error("paygate-webhook: payment has no ipn_token", payment.id)
      return new Response(JSON.stringify({ error: "Invalid webhook" }), {
        status: 403, headers: { "Content-Type": "application/json" },
      })
    }

    // P0-2: constant-time token comparison
    if (!constantTimeEqual(parsed.ipnToken, payment.ipn_token)) {
      console.error("paygate-webhook: ipn_token mismatch for payment", payment.id)
      return new Response(JSON.stringify({ error: "Invalid webhook" }), {
        status: 403, headers: { "Content-Type": "application/json" },
      })
    }

    // P0-3: pending notifications and documented statuses
    if (parsed.isPending || parsed.effectiveStatus === "pending") {
      console.log("paygate-webhook: payment", payment.id, "pending notification")
      return new Response(JSON.stringify({ received: true, result: "pending" }), {
        status: 200, headers: { "Content-Type": "application/json" },
      })
    }

    const KNOWN_STATUSES = new Set(["paid", "failed", "expired"])
    if (!KNOWN_STATUSES.has(parsed.effectiveStatus)) {
      console.log("paygate-webhook: unknown status", parsed.effectiveStatus, "for payment", payment.id)
      return new Response(JSON.stringify({ received: true, result: "rejected", error: "UNKNOWN_STATUS" }), {
        status: 200, headers: { "Content-Type": "application/json" },
      })
    }

    // P0-4a: validate coin
    if (parsed.coin && parsed.coin !== "usdc") {
      console.error("paygate-webhook: wrong coin", parsed.coin, "for payment", payment.id)
      return new Response(JSON.stringify({ received: true, result: "rejected", error: "COIN_MISMATCH" }), {
        status: 200, headers: { "Content-Type": "application/json" },
      })
    }

    // P0-4b: validate network
    if (parsed.network && parsed.network !== "polygon") {
      console.error("paygate-webhook: wrong network", parsed.network, "for payment", payment.id)
      return new Response(JSON.stringify({ received: true, result: "rejected", error: "NETWORK_MISMATCH" }), {
        status: 200, headers: { "Content-Type": "application/json" },
      })
    }

    // P0-4c: parse value as decimal
    if (!parsed.valueValid) {
      console.error("paygate-webhook: invalid value", parsed.rawValue, "for payment", payment.id)
      return new Response(JSON.stringify({ received: true, result: "rejected", error: "INVALID_VALUE" }), {
        status: 200, headers: { "Content-Type": "application/json" },
      })
    }

    // P0-4d: minimum confirmations check (applies to effectiveStatus === "paid", never bypassed)
    if (parsed.effectiveStatus === "paid") {
      if (!parsed.confirmationsValid || parsed.confirmations < PAYGATE_MIN_CONFIRMATIONS) {
        console.log("paygate-webhook: payment", payment.id, "pending, confirmations", parsed.confirmations)
        return new Response(JSON.stringify({ received: true, result: "pending", confirmations: parsed.confirmations }), {
          status: 200, headers: { "Content-Type": "application/json" },
        })
      }
    }

    // P0-7 / P0-8: delegate to SECURITY DEFINER RPC
    const { data: rpcResult, error: rpcError } = await supabase.rpc("finalize_paygate_payment", {
      p_payment_id: payment.id,
      p_txid: parsed.txid,
      p_actual_value: parsed.actualValue,
      p_coin: parsed.coin,
      p_network: parsed.network,
      p_confirmations: parsed.confirmations,
      p_paygate_status: parsed.effectiveStatus,
      p_amount_tolerance: PAYGATE_AMOUNT_TOLERANCE,
    })

    if (rpcError) {
      console.error("paygate-webhook: RPC error for payment", payment.id, rpcError)
      return new Response(JSON.stringify({ received: true, result: "rejected", error: "RPC_FAILED" }), {
        status: 200, headers: { "Content-Type": "application/json" },
      })
    }

    const result = rpcResult as Record<string, unknown>
    const resultStr = String(result?.result || "rejected")
    console.log("paygate-webhook: payment", payment.id, "result", resultStr)

    if (resultStr === "processed" || resultStr === "already_processed") {
      return new Response("ok", {
        status: 200, headers: { "Content-Type": "text/plain; charset=utf-8" },
      })
    }

    return new Response(JSON.stringify({ received: true, ...result }), {
      status: 200, headers: { "Content-Type": "application/json" },
    })

  } catch (err) {
    console.error("paygate-webhook: unhandled error", err instanceof Error ? err.stack : String(err))
    return new Response(JSON.stringify({ received: true, result: "rejected", error: "INTERNAL" }), {
      status: 200, headers: { "Content-Type": "application/json" },
    })
  }
})
