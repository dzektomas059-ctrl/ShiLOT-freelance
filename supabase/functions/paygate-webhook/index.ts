import { serve } from "https://deno.land/std@0.177.0/http/server.ts"
import { createClient } from "https://esm.sh/@supabase/supabase-js@2"

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")
const PAYGATE_MIN_CONFIRMATIONS = Number(Deno.env.get("PAYGATE_MIN_CONFIRMATIONS") || "1")
const PAYGATE_AMOUNT_TOLERANCE = Number(Deno.env.get("PAYGATE_AMOUNT_TOLERANCE") || "0.01")

if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
  throw new Error("Missing required environment variables")
}

function constantTimeEqual(a: string, b: string): boolean {
  const maxLen = Math.max(a.length, b.length)
  let result = a.length ^ b.length
  for (let i = 0; i < maxLen; i++) {
    const ca = i < a.length ? a.charCodeAt(i) : 0
    const cb = i < b.length ? b.charCodeAt(i) : 0
    result |= ca ^ cb
  }
  return result === 0
}

serve(async (req) => {
  if (req.method !== "GET" && req.method !== "POST") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), {
      status: 405, headers: { "Content-Type": "application/json" },
    })
  }

  try {
    const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY)

    let params: Record<string, string> = {}
    if (req.method === "POST") {
      const body = await req.json()
      params = body
    } else {
      const url = new URL(req.url)
      for (const [k, v] of url.searchParams) params[k] = v
    }

    const {
      address_in,
      txid,
      value,
      status: pgStatus,
      ipn_token,
      coin,
      network,
      confirmations,
    } = params

    // Sanitised log: never log ipn_token or raw payload
    const safeLog = {
      address_in: address_in || "",
      txid: txid ? txid.substring(0, 12) + "…" : "",
      value: value || "",
      status: pgStatus || "",
      coin: coin || "",
      network: network || "",
      confirmations: confirmations || "",
    }
    console.log("paygate-webhook: incoming", JSON.stringify(safeLog))

    if (!address_in) {
      return new Response(JSON.stringify({ error: "Missing address_in" }), {
        status: 400, headers: { "Content-Type": "application/json" },
      })
    }

    const { data: payment, error: lookupError } = await supabase
      .from("paygate_payments")
      .select("id, order_id, user_id, amount, quoted_usdc_amount, source_amount, status, payin_address, type, ipn_token, coin, network")
      .eq("payin_address", address_in)
      .maybeSingle()

    if (lookupError || !payment) {
      console.error("paygate-webhook: payment not found for address_in", address_in)
      return new Response(JSON.stringify({ error: "Payment not found" }), {
        status: 404, headers: { "Content-Type": "application/json" },
      })
    }

    // P0-1a: ipn_token presence in request
    if (!ipn_token) {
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
    if (!constantTimeEqual(ipn_token, payment.ipn_token)) {
      console.error("paygate-webhook: ipn_token mismatch for payment", payment.id)
      return new Response(JSON.stringify({ error: "Invalid webhook" }), {
        status: 403, headers: { "Content-Type": "application/json" },
      })
    }

    // P0-3: only documented statuses
    const SUCCESS_STATUSES = new Set(["paid"])
    const KNOWN_STATUSES = new Set(["paid", "failed", "expired"])

    if (pgStatus && !KNOWN_STATUSES.has(pgStatus)) {
      console.log("paygate-webhook: unknown status", pgStatus, "for payment", payment.id)
      return new Response(JSON.stringify({ received: true, result: "rejected", error: "UNKNOWN_STATUS" }), {
        status: 200, headers: { "Content-Type": "application/json" },
      })
    }

    // P0-4a: validate coin
    if (coin && coin.toLowerCase() !== "usdc") {
      console.error("paygate-webhook: wrong coin", coin, "for payment", payment.id)
      return new Response(JSON.stringify({ received: true, result: "rejected", error: "COIN_MISMATCH" }), {
        status: 200, headers: { "Content-Type": "application/json" },
      })
    }

    // P0-4b: validate network
    if (network && network.toLowerCase() !== "polygon") {
      console.error("paygate-webhook: wrong network", network, "for payment", payment.id)
      return new Response(JSON.stringify({ received: true, result: "rejected", error: "NETWORK_MISMATCH" }), {
        status: 200, headers: { "Content-Type": "application/json" },
      })
    }

    // P0-4c: parse value as decimal
    const actualValue = value !== undefined && value !== null && value !== ""
      ? Number(value)
      : 0
    if (!Number.isFinite(actualValue) || actualValue < 0) {
      console.error("paygate-webhook: invalid value", value, "for payment", payment.id)
      return new Response(JSON.stringify({ received: true, result: "rejected", error: "INVALID_VALUE" }), {
        status: 200, headers: { "Content-Type": "application/json" },
      })
    }

    // P0-4d: minimum confirmations check (only for paid)
    if (pgStatus === "paid") {
      const confCount = Number(confirmations || 0)
      if (!Number.isInteger(confCount) || confCount < PAYGATE_MIN_CONFIRMATIONS) {
        console.log("paygate-webhook: payment", payment.id, "pending, confirmations", confCount)
        return new Response(JSON.stringify({ received: true, result: "pending", confirmations: confCount }), {
          status: 200, headers: { "Content-Type": "application/json" },
        })
      }
    }

    // P0-5: unique txid check — already enforced by idx_paygate_txid at DB level
    // P0-6: no full payload logging — already implemented above

    // P0-7 / P0-8: delegate to SECURITY DEFINER RPC
    const { data: rpcResult, error: rpcError } = await supabase.rpc("finalize_paygate_payment", {
      p_payment_id: payment.id,
      p_txid: (txid || "").trim(),
      p_actual_value: actualValue,
      p_coin: (coin || "").toLowerCase(),
      p_network: (network || "").toLowerCase(),
      p_confirmations: Number(confirmations || 0),
      p_paygate_status: pgStatus || "paid",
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
