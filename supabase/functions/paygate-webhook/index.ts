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

    // PayGate.to callback sends: address_in, txid, value, status, ipn_token, coin, confirmations
    const { address_in, txid, value, status: pgStatus, ipn_token, coin, confirmations } = params

    if (!address_in) {
      return new Response(JSON.stringify({ error: "Missing address_in" }), {
        status: 400, headers: { "Content-Type": "application/json" },
      })
    }

    const { data: payment, error: lookupError } = await supabase
      .from("paygate_payments")
      .select("id, order_id, user_id, amount, status, payin_address, type")
      .eq("payin_address", address_in)
      .maybeSingle()

    if (lookupError || !payment) {
      return new Response(JSON.stringify({ error: "Payment not found" }), {
        status: 404, headers: { "Content-Type": "application/json" },
      })
    }

    if (payment.status === "paid") {
      return new Response(JSON.stringify({ received: true, idempotent: true }), {
        status: 200, headers: { "Content-Type": "application/json" },
      })
    }

    const minConfirmations = 1
    const confCount = Number(confirmations || 0)
    if (confCount < minConfirmations) {
      return new Response(JSON.stringify({ received: true, pending: true }), {
        status: 200, headers: { "Content-Type": "application/json" },
      })
    }

    const now = new Date().toISOString()
    await supabase
      .from("paygate_payments")
      .update({
        status: "paid",
        txid: txid || "",
        paid_at: now,
      })
      .eq("id", payment.id)

    const paidAmount = Number(payment.amount)

    if (payment.type === "deposit") {
      // Credit user's balance
      await supabase
        .from("profiles")
        .update({ balance: supabase.rpc("increment_balance", { p_amount: paidAmount }) })
        .eq("id", payment.user_id)

      await supabase.from("notifications").insert({
        user_id: payment.user_id,
        type: "system",
        title: "Баланс пополнен",
        body: `Ваш баланс пополнен на $${paidAmount} USDC через PayGate.`,
        link: "#me",
      })

      return new Response(JSON.stringify({ received: true }), {
        status: 200, headers: { "Content-Type": "application/json" },
      })
    }

    // Order payment
    const { data: order } = await supabase
      .from("orders")
      .select("id, price, client_id, freelancer_id, title")
      .eq("id", payment.order_id)
      .single()

    if (order) {
      await supabase
        .from("orders")
        .update({
          status: "paid_escrow",
          escrow_amount: order.price,
          payment_proof: `paygate:${payment.id}:${txid || ""}`,
          updated_at: now,
        })
        .eq("id", order.id)

      await supabase.from("notifications").insert({
        user_id: order.freelancer_id,
        type: "order",
        title: "Заказ оплачен через Safe Deal",
        body: `Заказ «${order.title}» оплачен. Средства в холде. Можете приступать к работе.`,
        data: { orderId: order.id, amount: order.price },
        link: "#me?tab=orders",
      })

      await supabase.from("notifications").insert({
        user_id: order.client_id,
        type: "order",
        title: "Оплата подтверждена",
        body: `Ваш платёж за «${order.title}» подтверждён. Средства в холде до завершения работы.`,
        data: { orderId: order.id, amount: order.price },
        link: "#me?tab=orders",
      })
    }

    return new Response(JSON.stringify({ received: true }), {
      status: 200, headers: { "Content-Type": "application/json" },
    })

  } catch (err) {
    return new Response(JSON.stringify({ error: err.message }), {
      status: 500, headers: { "Content-Type": "application/json" },
    })
  }
})
