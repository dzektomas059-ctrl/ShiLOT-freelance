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
      console.error("paygate-webhook: missing address_in")
      return new Response(JSON.stringify({ error: "Missing address_in" }), {
        status: 400, headers: { "Content-Type": "application/json" },
      })
    }

    const { data: payment, error: lookupError } = await supabase
      .from("paygate_payments")
      .select("id, order_id, user_id, amount, status, payin_address, type, ipn_token")
      .eq("payin_address", address_in)
      .maybeSingle()

    if (lookupError || !payment) {
      console.error("paygate-webhook: payment not found for address_in", address_in, lookupError)
      return new Response(JSON.stringify({ error: "Payment not found" }), {
        status: 404, headers: { "Content-Type": "application/json" },
      })
    }

    if (ipn_token && payment.ipn_token && ipn_token !== payment.ipn_token) {
      console.error("paygate-webhook: ipn_token mismatch for payment", payment.id)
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

    const minConfirmations = 1
    const confCount = Number(confirmations || 0)
    if (confCount < minConfirmations) {
      console.log("paygate-webhook: payment", payment.id, "pending, confirmations", confCount)
      return new Response(JSON.stringify({ received: true, pending: true }), {
        status: 200, headers: { "Content-Type": "application/json" },
      })
    }

    const now = new Date().toISOString()
    console.log("paygate-webhook: confirming payment", payment.id, "txid", txid, "value", value)
    const { error: updateError } = await supabase
      .from("paygate_payments")
      .update({
        status: "paid",
        txid: txid || "",
        paid_at: now,
      })
      .eq("id", payment.id)
      .eq("status", "pending")

    if (updateError) {
      console.error("paygate-webhook: failed to update payment status", updateError)
      return new Response(JSON.stringify({ error: "Failed to update payment" }), {
        status: 500, headers: { "Content-Type": "application/json" },
      })
    }

    const paidAmount = Number(payment.amount)

    if (payment.type === "deposit") {
      const { error: rpcError } = await supabase.rpc("increment_balance", {
        p_user_id: payment.user_id,
        p_amount: paidAmount,
      })

      if (rpcError) {
        console.error("paygate-webhook: increment_balance failed", rpcError)
        return new Response(JSON.stringify({ error: "Failed to credit balance" }), {
          status: 500, headers: { "Content-Type": "application/json" },
        })
      }

      const { error: notifError } = await supabase.from("notifications").insert({
        user_id: payment.user_id,
        type: "system",
        title: "Баланс пополнен",
        body: `Ваш баланс пополнен на $${paidAmount} USDC через PayGate.`,
        link: "#me",
      })

      if (notifError) {
        console.error("paygate-webhook: notification insert failed", notifError)
      }

      return new Response(JSON.stringify({ received: true }), {
        status: 200, headers: { "Content-Type": "application/json" },
      })
    }

    // Order payment
    const { data: order, error: orderError } = await supabase
      .from("orders")
      .select("id, price, client_id, freelancer_id, title")
      .eq("id", payment.order_id)
      .single()

    if (orderError || !order) {
      console.error("paygate-webhook: order not found for payment", payment.id, orderError)
      return new Response(JSON.stringify({ error: "Order not found" }), {
        status: 404, headers: { "Content-Type": "application/json" },
      })
    }

    const { error: orderUpdateError } = await supabase
      .from("orders")
      .update({
        status: "paid_escrow",
        escrow_amount: order.price,
        payment_proof: `paygate:${payment.id}:${txid || ""}`,
        updated_at: now,
      })
      .eq("id", order.id)

    if (orderUpdateError) {
      console.error("paygate-webhook: order update failed", orderUpdateError)
      return new Response(JSON.stringify({ error: "Failed to update order" }), {
        status: 500, headers: { "Content-Type": "application/json" },
      })
    }

    const { error: notifError1 } = await supabase.from("notifications").insert({
      user_id: order.freelancer_id,
      type: "order",
      title: "Заказ оплачен через Safe Deal",
      body: `Заказ «${order.title}» оплачен. Средства в холде. Можете приступать к работе.`,
      data: { orderId: order.id, amount: order.price },
      link: "#me?tab=orders",
    })

    if (notifError1) {
      console.error("paygate-webhook: freelancer notification failed", notifError1)
    }

    const { error: notifError2 } = await supabase.from("notifications").insert({
      user_id: order.client_id,
      type: "order",
      title: "Оплата подтверждена",
      body: `Ваш платёж за «${order.title}» подтверждён. Средства в холде до завершения работы.`,
      data: { orderId: order.id, amount: order.price },
      link: "#me?tab=orders",
    })

    if (notifError2) {
      console.error("paygate-webhook: client notification failed", notifError2)
    }

    return new Response(JSON.stringify({ received: true }), {
      status: 200, headers: { "Content-Type": "application/json" },
    })

  } catch (err) {
    console.error("paygate-webhook: unhandled error", err instanceof Error ? err.stack : String(err))
    return new Response(JSON.stringify({ error: err instanceof Error ? err.message : String(err) }), {
      status: 500, headers: { "Content-Type": "application/json" },
    })
  }
})
