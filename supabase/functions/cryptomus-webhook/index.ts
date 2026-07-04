import { serve } from "https://deno.land/std@0.177.0/http/server.ts"
import { createClient } from "https://esm.sh/@supabase/supabase-js@2"

const CRYPTOMUS_API_KEY = Deno.env.get("CRYPTOMUS_API_KEY")
const SUPABASE_URL = Deno.env.get("SUPABASE_URL")
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")

if (!CRYPTOMUS_API_KEY || !SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
  throw new Error("Missing required environment variables")
}

function verifySignature(body: string, signature: string): boolean {
  const encoder = new TextEncoder()
  const base64 = btoa(body)
  const md5 = base64 + CRYPTOMUS_API_KEY
  const data = encoder.encode(md5)
  const expected = crypto.subtle.digest("MD5", data).then(hash => {
    return Array.from(new Uint8Array(hash)).map(b => b.toString(16).padStart(2, "0")).join("")
  })
  return expected.then(e => e === signature)
}

serve(async (req) => {
  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), {
      status: 405, headers: { "Content-Type": "application/json" },
    })
  }

  try {
    const body = await req.text()
    const signature = req.headers.get("sign") ?? ""

    const isValid = await verifySignature(body, signature)
    if (!isValid) {
      return new Response(JSON.stringify({ error: "Invalid signature" }), {
        status: 400, headers: { "Content-Type": "application/json" },
      })
    }

    const event = JSON.parse(body)
    const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY)

    if (event.status === "paid" || event.status === "completed") {
      const cryptomusUuid = event.uuid
      const orderId = event.order_id

      const { data: payment, error: lookupError } = await supabase
        .from("cryptomus_payments")
        .select("id, user_id, amount, status")
        .eq("id", orderId)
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

      const { data: profile } = await supabase
        .from("profiles")
        .select("balance")
        .eq("id", payment.user_id)
        .single()

      const newBalance = (profile?.balance || 0) + Number(payment.amount)

      await supabase
        .from("profiles")
        .update({ balance: newBalance })
        .eq("id", payment.user_id)

      await supabase
        .from("cryptomus_payments")
        .update({ status: "paid", updated_at: new Date().toISOString() })
        .eq("id", payment.id)

      await supabase.from("notifications").insert({
        user_id: payment.user_id,
        type: "payment",
        title: "Баланс пополнен",
        body: `Ваш баланс пополнен на ${payment.amount} USD через Cryptomus`,
        data: { amount: payment.amount, paymentId: payment.id, method: "cryptomus" },
        link: "/me",
      })
    }

    if (event.status === "expired" || event.status === "cancel") {
      const orderId = event.order_id
      await supabase
        .from("cryptomus_payments")
        .update({ status: "expired", updated_at: new Date().toISOString() })
        .eq("id", orderId)
    }

    return new Response(JSON.stringify({ received: true }), {
      status: 200, headers: { "Content-Type": "application/json" },
    })
  } catch (err) {
    return new Response(
      JSON.stringify({ error: err.message }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    )
  }
})
