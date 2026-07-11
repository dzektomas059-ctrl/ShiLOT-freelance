import { serve } from "https://deno.land/std@0.177.0/http/server.ts"
import { createClient } from "https://esm.sh/@supabase/supabase-js@2"

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")

if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
  throw new Error("Missing required environment variables")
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

    console.log("paygate-webhook: incoming params", JSON.stringify(params))

    const { address_in, txid, value, status: pgStatus, ipn_token, coin, confirmations } = params

    if (!address_in) {
      return new Response(JSON.stringify({ error: "Missing address_in" }), {
        status: 400, headers: { "Content-Type": "application/json" },
      })
    }

    const { data: payment, error: lookupError } = await supabase
      .from("paygate_payments")
      .select("id, order_id, user_id, amount, status, payin_address, type, ipn_token, coin, network")
      .eq("payin_address", address_in)
      .maybeSingle()

    if (lookupError || !payment) {
      console.error("paygate-webhook: payment not found for address_in", address_in, lookupError)
      return new Response(JSON.stringify({ error: "Payment not found" }), {
        status: 404, headers: { "Content-Type": "application/json" },
      })
    }

    // P0-1: MANDATORY ipn_token check — reject if any token mismatch
    if (!ipn_token || !payment.ipn_token || ipn_token !== payment.ipn_token) {
      console.error("paygate-webhook: ipn_token missing or mismatch for payment", payment.id)
      return new Response(JSON.stringify({ error: "Invalid ipn_token" }), {
        status: 403, headers: { "Content-Type": "application/json" },
      })
    }

    if (pgStatus === "failed" || pgStatus === "expired") {
      console.log("paygate-webhook: payment", payment.id, "marked as", pgStatus)
      await supabase.from("paygate_payments").update({ status: pgStatus }).eq("id", payment.id)
      return new Response(JSON.stringify({ received: true, status: pgStatus }), {
        status: 200, headers: { "Content-Type": "application/json" },
      })
    }

    if (payment.status === "paid") {
      console.log("paygate-webhook: payment", payment.id, "already paid (idempotent)")
      return new Response(JSON.stringify({ received: true, idempotent: true }), {
        status: 200, headers: { "Content-Type": "application/json" },
      })
    }

    // Require minimum confirmations
    const minConfirmations = 1
    const confCount = Number(confirmations || 0)
    if (confCount < minConfirmations) {
      console.log("paygate-webhook: payment", payment.id, "pending, confirmations", confCount)
      return new Response(JSON.stringify({ received: true, pending: true }), {
        status: 200, headers: { "Content-Type": "application/json" },
      })
    }

    // Delegate to atomic SECURITY DEFINER RPC (FOR UPDATE row lock + balance/order in one tx)
    const actualValue = Number(value || 0)
    const { data: rpcResult, error: rpcError } = await supabase.rpc("confirm_paygate_payment", {
      p_payment_id: payment.id,
      p_txid: txid || "",
      p_actual_value: actualValue,
      p_coin: coin || "usdc",
      p_network: payment.network || "polygon",
    })

    if (rpcError) {
      console.error("paygate-webhook: RPC failed", rpcError)
      return new Response(JSON.stringify({ error: "Failed to confirm payment" }), {
        status: 500, headers: { "Content-Type": "application/json" },
      })
    }

    const result = rpcResult as Record<string, unknown>
    if (!result?.ok) {
      console.error("paygate-webhook: RPC returned error", result)
      return new Response(JSON.stringify({ error: result?.error || "Unknown error" }), {
        status: 400, headers: { "Content-Type": "application/json" },
      })
    }

    console.log("paygate-webhook: payment", payment.id, "confirmed", result)
    return new Response(JSON.stringify({ received: true, ...result }), {
      status: 200, headers: { "Content-Type": "application/json" },
    })

  } catch (err) {
    console.error("paygate-webhook: unhandled error", err instanceof Error ? err.stack : String(err))
    return new Response(JSON.stringify({ error: err instanceof Error ? err.message : String(err) }), {
      status: 500, headers: { "Content-Type": "application/json" },
    })
  }
})
