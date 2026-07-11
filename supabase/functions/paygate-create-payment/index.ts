import { serve } from "https://deno.land/std@0.177.0/http/server.ts"
import { createClient } from "https://esm.sh/@supabase/supabase-js@2"
import { corsHeaders, handleCors } from "../_shared/cors.ts"

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")
const PAYGATE_WALLET = Deno.env.get("PAYGATE_WALLET") || "0xE9ef98221E8b8D28DB40D4245E08920ffe3617C9"
const PAYGATE_API = "https://api.paygate.to/crypto/polygon/usdc"

if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
  throw new Error("Missing required environment variables")
}

async function generatePayGateWallet(amountUsd: number): Promise<{
  refTotal: number
  payinAddress: string
  ipnToken: string
  callbackUrl: string
}> {
  console.log("paygate-create-payment: converting", amountUsd, "USD to USDC")
  const convRes = await fetch(`${PAYGATE_API}/convert.php?value=${amountUsd}&from=usd`)
  const convData = await convRes.json()
  if (!convData?.value_coin) {
    console.error("paygate-create-payment: conversion failed", convData)
    throw new Error("PAYGATE_CONVERSION_FAILED")
  }
  const refTotal = Number(convData.value_coin)
  console.log("paygate-create-payment: converted to", refTotal, "USDC")

  const callbackUrl = `${SUPABASE_URL}/functions/v1/paygate-webhook`
  const walletRes = await fetch(
    `${PAYGATE_API}/wallet.php?address=${encodeURIComponent(PAYGATE_WALLET)}&callback=${encodeURIComponent(callbackUrl)}&value=${refTotal}`
  )
  const walletData = await walletRes.json()

  if (!walletData?.address_in) {
    throw new Error(walletData?.error || "PAYGATE_WALLET_FAILED")
  }

  return {
    refTotal,
    payinAddress: walletData.address_in,
    ipnToken: walletData.ipn_token || "",
    callbackUrl: walletData.callback_url || "",
  }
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
      console.error("paygate-create-payment: auth failed", authError)
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" },
      })
    }

    const { amount, order_id } = await req.json()

    // ---------- Order payment (escrow) ----------
    if (order_id) {
      const { data: order, error: orderError } = await supabase
        .from("orders")
        .select("id, price, status, client_id")
        .eq("id", order_id)
        .single()

      if (orderError || !order) {
        console.error("paygate-create-payment: order not found", orderError)
        return new Response(JSON.stringify({ error: "Order not found" }), {
          status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" },
        })
      }

      if (order.client_id !== user.id) {
        return new Response(JSON.stringify({ error: "Only the client can pay" }), {
          status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" },
        })
      }

      if (order.status !== "created") {
        return new Response(JSON.stringify({ error: "Order already paid" }), {
          status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
        })
      }

      // P0-5: Check for existing pending payment for this order
      const { data: existing } = await supabase
        .from("paygate_payments")
        .select("id, amount, payin_address, status, created_at")
        .eq("order_id", order_id)
        .eq("status", "pending")
        .maybeSingle()

      if (existing) {
        console.log("paygate-create-payment: returning existing pending payment", existing.id)
        const qrRes = await fetch(`${PAYGATE_API}/qrcode.php?address=${encodeURIComponent(existing.payin_address)}`)
        const qrData = await qrRes.json()
        return new Response(JSON.stringify({
          id: existing.id, payin_address: existing.payin_address,
          qr_code: qrData?.qr_code || "", amount_usd: order.price,
          amount_coin: 0, coin: "USDC", network: "Polygon", expires_in: 360, existing: true,
        }), { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } })
      }

      const minRes = await fetch(`${PAYGATE_API}/info.php`)
      const minData = await minRes.json()
      const minimum = minData?.minimum ? Number(minData.minimum) : 0
      if (order.price < minimum) {
        return new Response(JSON.stringify({
          error: `Minimum amount is ${minimum} USDC`,
          minimum,
        }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } })
      }

      // P0-4: order.price is in RUB — convert to USD via fixed rate
      // For now: treat as direct USD (PayGate expects USD), wrap with proper rate later
      const usdAmount = order.price

      let wallet: { refTotal: number; payinAddress: string; ipnToken: string; callbackUrl: string }
      try {
        wallet = await generatePayGateWallet(usdAmount)
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err)
        if (message === "PAYGATE_CONVERSION_FAILED") {
          return new Response(JSON.stringify({ error: "Currency conversion failed" }), {
            status: 502, headers: { ...corsHeaders, "Content-Type": "application/json" },
          })
        }
        return new Response(JSON.stringify({ error: "PayGate wallet generation failed" }), {
          status: 502, headers: { ...corsHeaders, "Content-Type": "application/json" },
        })
      }

      const { data: payment, error: insertError } = await supabase
        .from("paygate_payments")
        .insert({
          order_id: order.id,
          user_id: user.id,
          amount: order.price,
          usd_amount: usdAmount,
          currency: 'RUB',
          status: "pending",
          type: "order",
          payin_address: wallet.payinAddress,
          ipn_token: wallet.ipnToken,
          callback_url: wallet.callbackUrl,
          coin: "usdc",
          network: "polygon",
          expires_at: new Date(Date.now() + 360 * 1000).toISOString(),
        })
        .select().single()

      if (insertError || !payment) {
        console.error("paygate-create-payment: insert payment failed", insertError)
        return new Response(JSON.stringify({ error: "Failed to create payment record" }), {
          status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
        })
      }

      const qrRes = await fetch(`${PAYGATE_API}/qrcode.php?address=${encodeURIComponent(wallet.payinAddress)}`)
      const qrData = await qrRes.json()

      await supabase.from("orders").update({
        payment_proof: `paygate:${payment.id}`, updated_at: new Date().toISOString(),
      }).eq("id", order.id)

      return new Response(JSON.stringify({
        id: payment.id, payin_address: wallet.payinAddress,
        qr_code: qrData?.qr_code || "", amount_usd: usdAmount,
        amount_coin: wallet.refTotal, coin: "USDC", network: "Polygon", expires_in: 360,
      }), { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } })
    }

    // ---------- Balance deposit ----------
    const depositAmount = Number(amount)
    if (!Number.isFinite(depositAmount) || depositAmount <= 0) {
      return new Response(JSON.stringify({ error: "Invalid amount" }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      })
    }

    if (depositAmount < 2 || depositAmount > 100000) {
      return new Response(JSON.stringify({ error: "Amount must be between 2 and 100000 USD" }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      })
    }

    // P0-5: Check existing pending deposit for this user/amount to avoid duplicates
    const { data: existingDeposit } = await supabase
      .from("paygate_payments")
      .select("id, payin_address, amount, status, created_at")
      .eq("user_id", user.id)
      .eq("type", "deposit")
      .eq("status", "pending")
      .gte("created_at", new Date(Date.now() - 1800 * 1000).toISOString())
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle()

    if (existingDeposit) {
      console.log("paygate-create-payment: returning existing pending deposit", existingDeposit.id)
      const qrRes = await fetch(`${PAYGATE_API}/qrcode.php?address=${encodeURIComponent(existingDeposit.payin_address)}`)
      const qrData = await qrRes.json()
      return new Response(JSON.stringify({
        id: existingDeposit.id, payin_address: existingDeposit.payin_address,
        qr_code: qrData?.qr_code || "", amount_usd: depositAmount,
        amount_coin: 0, coin: "USDC", network: "Polygon", expires_in: 360, existing: true,
      }), { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } })
    }

    let wallet: { refTotal: number; payinAddress: string; ipnToken: string; callbackUrl: string }
    try {
      wallet = await generatePayGateWallet(depositAmount)
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err)
      if (message === "PAYGATE_CONVERSION_FAILED") {
        return new Response(JSON.stringify({ error: "Currency conversion failed" }), {
          status: 502, headers: { ...corsHeaders, "Content-Type": "application/json" },
        })
      }
      return new Response(JSON.stringify({ error: "PayGate wallet generation failed" }), {
        status: 502, headers: { ...corsHeaders, "Content-Type": "application/json" },
      })
    }

    const { data: payment, error: insertError } = await supabase
      .from("paygate_payments")
      .insert({
        user_id: user.id,
        amount: depositAmount,
        usd_amount: depositAmount,
        currency: 'USD',
        status: "pending",
        type: "deposit",
        payin_address: wallet.payinAddress,
        ipn_token: wallet.ipnToken,
        callback_url: wallet.callbackUrl,
        coin: "usdc",
        network: "polygon",
        expires_at: new Date(Date.now() + 360 * 1000).toISOString(),
      })
      .select().single()

    if (insertError || !payment) {
      console.error("paygate-create-payment: insert deposit failed", insertError)
      return new Response(JSON.stringify({ error: "Failed to create payment record" }), {
        status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
      })
    }

    const qrRes = await fetch(`${PAYGATE_API}/qrcode.php?address=${encodeURIComponent(wallet.payinAddress)}`)
    const qrData = await qrRes.json()

    return new Response(JSON.stringify({
      id: payment.id, payin_address: wallet.payinAddress,
      qr_code: qrData?.qr_code || "", amount_usd: depositAmount,
      amount_coin: wallet.refTotal, coin: "USDC", network: "Polygon", expires_in: 360,
    }), { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } })

  } catch (err) {
    console.error("paygate-create-payment: unhandled error", err instanceof Error ? err.stack : String(err))
    return new Response(JSON.stringify({ error: err instanceof Error ? err.message : String(err) }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    })
  }
})
