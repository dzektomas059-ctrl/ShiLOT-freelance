import { serve } from "https://deno.land/std@0.177.0/http/server.ts"
import { createClient } from "https://esm.sh/@supabase/supabase-js@2"
import { corsHeaders, handleCors } from "../_shared/cors.ts"

const CRYPTOMUS_API_URL = "https://api.cryptomus.com/v1/payment"
const CRYPTOMUS_MERCHANT_ID = Deno.env.get("CRYPTOMUS_MERCHANT_ID")
const CRYPTOMUS_API_KEY = Deno.env.get("CRYPTOMUS_API_KEY")
const SUPABASE_URL = Deno.env.get("SUPABASE_URL")
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")
const SITE_URL = Deno.env.get("SITE_URL") || "https://dzektomas059-ctrl.github.io/minilit-freelance"

if (!CRYPTOMUS_MERCHANT_ID || !CRYPTOMUS_API_KEY || !SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
  throw new Error("Missing required environment variables")
}

function createSignature(body: Record<string, unknown>): string {
  const json = JSON.stringify(body)
  const base64 = btoa(json)
  const md5 = base64 + CRYPTOMUS_API_KEY
  const encoder = new TextEncoder()
  const data = encoder.encode(md5)
  return crypto.subtle.digest("MD5", data).then(hash => {
    const hex = Array.from(new Uint8Array(hash)).map(b => b.toString(16).padStart(2, "0")).join("")
    return hex
  })
}

serve(async (req) => {
  const corsRes = handleCors(req)
  if (corsRes) return corsRes

  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), {
      status: 405, headers: { ...corsHeaders, "Content-Type": "application/json" },
    })
  }

  try {
    const authHeader = req.headers.get("Authorization") ?? ""
    const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
      global: { headers: { Authorization: authHeader } },
    })

    const { data: { user }, error: authError } = await supabase.auth.getUser(
      authHeader.replace("Bearer ", "")
    )

    if (authError || !user) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" },
      })
    }

    const { amount } = await req.json()

    if (!amount || amount < 1 || amount > 100000) {
      return new Response(
        JSON.stringify({ error: "Amount must be between 1 and 100000 USD" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      )
    }

    const { data: payment, error: insertError } = await supabase
      .from("cryptomus_payments")
      .insert({
        user_id: user.id,
        amount: Math.round(amount),
        currency: "USD",
        status: "pending",
      })
      .select()
      .single()

    if (insertError || !payment) {
      return new Response(
        JSON.stringify({ error: "Failed to create payment record" }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      )
    }

    const cryptomusBody = {
      amount: amount.toString(),
      currency: "USD",
      order_id: payment.id,
      url_return: `${SITE_URL}/#me`,
      url_callback: `${SITE_URL}/api/cryptomus-webhook`,
      is_payment_multiple: false,
      lifetime: 360,
    }

    const signature = await createSignature(cryptomusBody)

    const cryptomusRes = await fetch(CRYPTOMUS_API_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        merchant: CRYPTOMUS_MERCHANT_ID,
        sign: signature,
      },
      body: JSON.stringify(cryptomusBody),
    })

    const cryptomusData = await cryptomusRes.json()

    if (!cryptomusRes.ok || cryptomusData.state !== 0) {
      await supabase
        .from("cryptomus_payments")
        .update({ status: "cancelled" })
        .eq("id", payment.id)

      return new Response(
        JSON.stringify({ error: cryptomusData.message || "Cryptomus API error" }),
        { status: 502, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      )
    }

    const result = cryptomusData.result

    await supabase
      .from("cryptomus_payments")
      .update({
        cryptomus_uuid: result.uuid,
        cryptomus_order_id: result.order_id,
        payment_url: result.url,
      })
      .eq("id", payment.id)

    return new Response(
      JSON.stringify({
        id: payment.id,
        payment_url: result.url,
        cryptomus_uuid: result.uuid,
        amount: amount,
      }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    )
  } catch (err) {
    return new Response(
      JSON.stringify({ error: err.message }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    )
  }
})
