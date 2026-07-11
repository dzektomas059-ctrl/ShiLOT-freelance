import { serve } from "https://deno.land/std@0.177.0/http/server.ts"
import { createClient } from "https://esm.sh/@supabase/supabase-js@2"
import { corsHeaders, handleCors } from "../_shared/cors.ts"

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")
const PAYGATE_WALLET = Deno.env.get("PAYGATE_WALLET") || "0xE9ef98221E8b8D28DB40D4245E08920ffe3617C9"
const PAYGATE_API = "https://api.paygate.to/crypto/polygon/usdc"
const EXCHANGE_RATE = Number(Deno.env.get("EXCHANGE_RATE")) || 90
const PAYMENT_TTL_SECONDS = 600

if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
  throw new Error("Missing required environment variables")
}

function isValidUUID(s: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s)
}

async function fetchPayGate(url: string, label: string, timeoutMs = 12000): Promise<any> {
  let res: Response
  try {
    res = await fetch(url, { signal: AbortSignal.timeout(timeoutMs) })
  } catch (err) {
    if (err instanceof DOMException && (err.name === "TimeoutError" || err.name === "AbortError")) {
      throw new Error(label + ": TIMEOUT")
    }
    throw err
  }
  if (!res.ok) {
    throw new Error(label + ": HTTP " + res.status)
  }
  const ct = res.headers.get("content-type") || ""
  if (!ct.includes("application/json")) {
    throw new Error(label + ": INVALID_CONTENT_TYPE")
  }
  let data: any
  try {
    data = await res.json()
  } catch (_) {
    throw new Error(label + ": INVALID_JSON")
  }
  if (data === null || typeof data !== "object") {
    throw new Error(label + ": EMPTY_RESPONSE")
  }
  return data
}

async function generatePayGateWallet(amountUsd: number): Promise<{
  refTotal: number
  payinAddress: string
  ipnToken: string
  callbackUrl: string
}> {
  const convData = await fetchPayGate(
    PAYGATE_API + "/convert.php?value=" + amountUsd + "&from=usd",
    "convert"
  )
  if (typeof convData.value_coin === "undefined") {
    console.error("paygate-create-payment: conversion failed", convData)
    throw new Error("PAYGATE_CONVERSION_FAILED")
  }
  const refTotal = Number(convData.value_coin)
  if (!Number.isFinite(refTotal) || refTotal <= 0) {
    console.error("paygate-create-payment: invalid quoted amount", refTotal)
    throw new Error("PAYGATE_CONVERSION_FAILED")
  }

  const callbackUrl = SUPABASE_URL + "/functions/v1/paygate-webhook"
  const walletData = await fetchPayGate(
    PAYGATE_API + "/wallet.php?address=" + encodeURIComponent(PAYGATE_WALLET) +
      "&callback=" + encodeURIComponent(callbackUrl) + "&value=" + refTotal,
    "wallet"
  )
  if (!walletData.address_in) {
    throw new Error("PAYGATE_WALLET_FAILED")
  }
  if (!walletData.ipn_token) {
    console.error("paygate-create-payment: empty ipn_token from PayGate")
    throw new Error("PAYGATE_NO_IPN_TOKEN")
  }

  return {
    refTotal,
    payinAddress: walletData.address_in,
    ipnToken: walletData.ipn_token,
    callbackUrl: walletData.callback_url || callbackUrl,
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

    const rawKey = req.headers.get("Idempotency-Key") || ""
    const idempotencyKey = rawKey.trim()
    if (idempotencyKey && !isValidUUID(idempotencyKey)) {
      return new Response(JSON.stringify({ error: "Invalid Idempotency-Key format; must be UUID" }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      })
    }

    const body = await req.json()
    const { amount: rawAmount, order_id } = body

    // --- Idempotency check: return existing non-expired payment ---
    if (idempotencyKey) {
      const { data: existing } = await supabase
        .from("paygate_payments")
        .select("id, status, payin_address, source_amount, source_currency, quoted_usdc_amount, exchange_rate, coin, network, expires_at, created_at, type")
        .eq("user_id", user.id)
        .eq("idempotency_key", idempotencyKey)
        .maybeSingle()

      if (existing) {
        if (existing.status === "expired") {
          return new Response(JSON.stringify({ error: "Idempotency key expired, use a new key" }), {
            status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
          })
        }
        const currentGen = new Date().toISOString()
        return new Response(JSON.stringify({
          id: existing.id,
          payin_address: existing.payin_address,
          source_amount: existing.source_amount,
          source_currency: existing.source_currency,
          quoted_usdc_amount: existing.quoted_usdc_amount,
          exchange_rate: existing.exchange_rate,
          coin: existing.coin || "USDC",
          network: existing.network || "Polygon",
          expires_at: existing.expires_at,
          created_at: existing.created_at,
          existing: true,
          _gen: currentGen,
        }), { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } })
      }
    }

    let sourceAmount: number
    let sourceCurrency = "RUB"
    let type: "order" | "deposit"

    // ---------- Order payment ----------
    if (order_id) {
      type = "order"
      const { data: order, error: orderError } = await supabase
        .from("orders")
        .select("id, price, status, client_id, title")
        .eq("id", order_id)
        .single()

      if (orderError || !order) {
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
        return new Response(JSON.stringify({ error: "Order already paid or processed" }), {
          status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
        })
      }

      const { data: existingPending } = await supabase
        .from("paygate_payments")
        .select("id")
        .eq("order_id", order_id)
        .eq("status", "pending")
        .maybeSingle()

      if (existingPending) {
        return new Response(JSON.stringify({ error: "A pending payment already exists for this order" }), {
          status: 409, headers: { ...corsHeaders, "Content-Type": "application/json" },
        })
      }

      sourceAmount = Number(order.price)
      if (!Number.isFinite(sourceAmount) || sourceAmount <= 0) {
        return new Response(JSON.stringify({ error: "Invalid order price" }), {
          status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
        })
      }
    } else {
      // ---------- Deposit ----------
      type = "deposit"
      sourceAmount = Number(rawAmount)
      if (!Number.isFinite(sourceAmount) || sourceAmount <= 0) {
        return new Response(JSON.stringify({ error: "Invalid amount" }), {
          status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
        })
      }
    }

    // --- Server-side RUB -> USD -> USDC conversion ---
    const usdAmount = sourceAmount / EXCHANGE_RATE
    if (usdAmount < 0.01) {
      return new Response(JSON.stringify({ error: "Amount too small after conversion" }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      })
    }

    let minimum = 0
    try {
      const infoData = await fetchPayGate(PAYGATE_API + "/info.php", "info")
      if (typeof infoData.minimum !== "undefined") minimum = Number(infoData.minimum)
    } catch (_) {
      // non-critical, fallback to 0
    }
    if (minimum > 0 && usdAmount < minimum) {
      return new Response(JSON.stringify({
        error: "Minimum amount is " + minimum + " USDC (~" + Math.ceil(minimum * EXCHANGE_RATE) + " RUB)",
        minimum_usdc: minimum,
        minimum_rub: Math.ceil(minimum * EXCHANGE_RATE),
      }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } })
    }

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
      if (message === "PAYGATE_NO_IPN_TOKEN") {
        return new Response(JSON.stringify({ error: "PayGate did not provide IPN token" }), {
          status: 502, headers: { ...corsHeaders, "Content-Type": "application/json" },
        })
      }
      return new Response(JSON.stringify({ error: "Payment provider unavailable" }), {
        status: 502, headers: { ...corsHeaders, "Content-Type": "application/json" },
      })
    }

    const now = new Date()
    const expiresAt = new Date(now.getTime() + PAYMENT_TTL_SECONDS * 1000).toISOString()

    const insertPayload: Record<string, unknown> = {
      user_id: user.id,
      type,
      source_amount: sourceAmount,
      source_currency: sourceCurrency,
      quoted_usdc_amount: wallet.refTotal,
      exchange_rate: EXCHANGE_RATE,
      amount: wallet.refTotal,
      usd_amount: usdAmount,
      currency: sourceCurrency,
      status: "pending",
      payin_address: wallet.payinAddress,
      ipn_token: wallet.ipnToken,
      callback_url: wallet.callbackUrl,
      coin: "usdc",
      network: "polygon",
      expires_at: expiresAt,
    }
    if (idempotencyKey) insertPayload.idempotency_key = idempotencyKey
    if (order_id) {
      insertPayload.order_id = order_id
    }

    const { data: payment, error: insertError } = await supabase
      .from("paygate_payments")
      .insert(insertPayload)
      .select()
      .single()

    if (insertError || !payment) {
      console.error("paygate-create-payment: insert failed", insertError)
      return new Response(JSON.stringify({ error: "Failed to create payment record" }), {
        status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
      })
    }

    const currentGen = now.toISOString()
    return new Response(JSON.stringify({
      id: payment.id,
      payin_address: wallet.payinAddress,
      source_amount: sourceAmount,
      source_currency: sourceCurrency,
      quoted_usdc_amount: wallet.refTotal,
      exchange_rate: EXCHANGE_RATE,
      coin: "USDC",
      network: "Polygon",
      expires_at: expiresAt,
      created_at: currentGen,
      // no qr_code — client builds QR from payin_address
    }), { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } })

  } catch (err) {
    console.error("paygate-create-payment: unhandled error", err instanceof Error ? err.stack : String(err))
    return new Response(JSON.stringify({ error: "Internal error" }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    })
  }
})