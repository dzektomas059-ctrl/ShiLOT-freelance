import { serve } from "https://deno.land/std@0.177.0/http/server.ts"
import { createClient } from "https://esm.sh/@supabase/supabase-js@2"
import { corsHeaders, handleCors, getOrigin } from "../_shared/cors.ts"
import { buildPayGateCallbackUrl, classifyExistingPayment, isValidUUID } from "../_shared/paygate.ts"

const FUNCTION_VERSION = "4ed9554"
const SUPABASE_URL = Deno.env.get("SUPABASE_URL")
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")
const SUPABASE_ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY")
const PAYGATE_WALLET = Deno.env.get("PAYGATE_WALLET")
const PAYGATE_RUB_PER_USD_STR = Deno.env.get("PAYGATE_RUB_PER_USD")
const PAYGATE_API = "https://api.paygate.to/crypto/polygon/usdc"
const PAYMENT_TTL_SECONDS = 600

async function fetchWithRetry(url: string, options: RequestInit, retries = 2): Promise<Response> {
  let lastErr: unknown
  for (let i = 0; i <= retries; i++) {
    try {
      const res = await fetch(url, options)
      if (res.ok) return res
      lastErr = { code: "HTTP_STATUS", status: res.status }
    } catch (e) { lastErr = e }
    if (i < retries) await new Promise(r => setTimeout(r, 400 * (i + 1)))
  }
  throw lastErr
}

type ErrorCode =
  | "CONFIGURATION_ERROR"
  | "UNAUTHORIZED"
  | "INVALID_IDEMPOTENCY_KEY"
  | "INVALID_JSON"
  | "INVALID_AMOUNT"
  | "AMOUNT_BELOW_MINIMUM"
  | "ORDER_NOT_FOUND"
  | "ORDER_FORBIDDEN"
  | "ORDER_NOT_PAYABLE"
  | "IDEMPOTENCY_CONFLICT"
  | "PAYMENT_IN_PROGRESS"
  | "PAYGATE_INFO_FAILED"
  | "PAYGATE_CONVERSION_FAILED"
  | "PAYGATE_WALLET_FAILED"
  | "DATABASE_READ_FAILED"
  | "DATABASE_INSERT_FAILED"
  | "DATABASE_UPDATE_FAILED"
  | "INTERNAL_ERROR"

interface SafeError {
  error: ErrorCode
  message: string
  request_id: string
  http_status: number
}

function safeErr(reqId: string, error: ErrorCode, message: string, status: number): SafeError {
  return { error, message, request_id: reqId, http_status: status }
}

function jsonResp(body: unknown, status: number, reqId: string, extraHeaders?: Record<string, string>, origin?: string | null): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...corsHeaders(origin),
      "Content-Type": "application/json",
      "X-ShiLOT-Function-Version": FUNCTION_VERSION,
      ...(extraHeaders || {}),
    },
  })
}

interface PayGateInfo {
  minimum: number
  rate?: number
}

const PAYGATE_DEFAULT_MINIMUM = 0.5

async function fetchPayGateInfo(reqId: string): Promise<PayGateInfo> {
  const url = PAYGATE_API + "/info.php"
  try {
    const res = await fetchWithRetry(url, { signal: AbortSignal.timeout(6000) })
    const ct = res.headers.get("content-type") || ""
    if (!ct.includes("application/json")) {
      console.error(JSON.stringify({ reqId, stage: "paygate_info", error: "CONTENT_TYPE", ct }))
      return { minimum: PAYGATE_DEFAULT_MINIMUM }
    }
    const data = await res.json()
    if (data === null || typeof data !== "object") {
      console.error(JSON.stringify({ reqId, stage: "paygate_info", error: "EMPTY" }))
      return { minimum: PAYGATE_DEFAULT_MINIMUM }
    }
    return { minimum: Number(data.minimum) || PAYGATE_DEFAULT_MINIMUM, rate: data.rate ? Number(data.rate) : undefined }
  } catch (err) {
    console.error(JSON.stringify({ reqId, stage: "paygate_info_failed", error: String(err) }))
    return { minimum: PAYGATE_DEFAULT_MINIMUM }
  }
}

interface PayGateConvert {
  value_coin: number
}

async function fetchPayGateConvert(amountUsd: number, reqId: string): Promise<PayGateConvert> {
  const url = PAYGATE_API + "/convert.php?value=" + amountUsd + "&from=usd"
  try {
    const res = await fetchWithRetry(url, { signal: AbortSignal.timeout(6000) })
    if (!res.ok) {
      console.error(JSON.stringify({ reqId, stage: "paygate_convert", httpStatus: res.status, contentType: res.headers.get("content-type") }))
      throw { code: "HTTP_STATUS", status: res.status } as const
    }
    const ct = res.headers.get("content-type") || ""
    if (!ct.includes("application/json")) {
      throw { code: "CONTENT_TYPE", ct } as const
    }
    const data = await res.json()
    if (data === null || typeof data !== "object") {
      throw { code: "EMPTY" } as const
    }
    if (typeof data.value_coin === "undefined") {
      console.error(JSON.stringify({ reqId, stage: "paygate_convert", error: "MISSING_VALUE_COIN" }))
      throw { code: "MISSING_VALUE_COIN" } as const
    }
    const refTotal = Number(data.value_coin)
    if (!Number.isFinite(refTotal) || refTotal <= 0) {
      console.error(JSON.stringify({ reqId, stage: "paygate_convert", error: "INVALID_VALUE_COIN", value: refTotal }))
      throw { code: "INVALID_VALUE_COIN" } as const
    }
    return { value_coin: refTotal }
  } catch (err) {
    console.error(JSON.stringify({ reqId, stage: "paygate_convert_fallback", usdAmount: amountUsd, error: String(err) }))
    return { value_coin: amountUsd }
  }
}

interface PayGateWallet {
  address_in: string
  ipn_token: string
  callback_url?: string
}

async function fetchPayGateWallet(refTotal: number, callbackUrl: string, reqId: string): Promise<PayGateWallet> {
  if (!PAYGATE_WALLET) {
    throw { code: "NO_PAYGATE_WALLET_SECRET" } as const
  }
  const url = PAYGATE_API + "/wallet.php?address=" + encodeURIComponent(PAYGATE_WALLET) +
    "&callback=" + encodeURIComponent(callbackUrl) + "&value=" + refTotal
  const res = await fetchWithRetry(url, { signal: AbortSignal.timeout(6000) })
  if (!res.ok) {
    console.error(JSON.stringify({ reqId, stage: "paygate_wallet", httpStatus: res.status, contentType: res.headers.get("content-type") }))
    throw { code: "HTTP_STATUS", status: res.status } as const
  }
  const ct = res.headers.get("content-type") || ""
  if (!ct.includes("application/json")) {
    throw { code: "CONTENT_TYPE", ct } as const
  }
  const data = await res.json()
  if (data === null || typeof data !== "object") {
    throw { code: "EMPTY" } as const
  }
  if (!data.address_in || !data.ipn_token) {
    console.error(JSON.stringify({ reqId, stage: "paygate_wallet", error: "MISSING_FIELDS", hasAddress: !!data.address_in, hasToken: !!data.ipn_token }))
    throw { code: "MISSING_FIELDS" } as const
  }
  return {
    address_in: data.address_in,
    ipn_token: data.ipn_token,
    callback_url: data.callback_url || callbackUrl,
  }
}

serve(async (req) => {
  const reqOrigin = getOrigin(req)
  const corsRes = handleCors(req)
  if (corsRes) return corsRes

  const sendJson = (body: unknown, status: number, reqId: string, extra?: Record<string, string>) =>
    jsonResp(body, status, reqId, extra, reqOrigin)

  const error = (err: SafeError) =>
    sendJson({ error: err.error, message: err.message, request_id: err.request_id }, err.http_status, err.request_id)

  const requestId = generateUUID()

  if (req.method !== "POST") {
    return sendJson({ error: "Method not allowed", request_id: requestId }, 405, requestId)
  }

  try {
    console.log(JSON.stringify({ reqId: requestId, stage: "auth_start" }))

    if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
      console.error(JSON.stringify({ reqId: requestId, stage: "config_error", error: "MISSING_SUPABASE_SECRETS" }))
      return error(safeErr(requestId, "CONFIGURATION_ERROR", "Server configuration incomplete", 500))
    }
    if (!PAYGATE_WALLET) {
      console.error(JSON.stringify({ reqId: requestId, stage: "config_error", error: "MISSING_PAYGATE_WALLET" }))
      return error(safeErr(requestId, "CONFIGURATION_ERROR", "Payment gateway not configured", 500))
    }

    let paygateRubPerUsd: number
    if (PAYGATE_RUB_PER_USD_STR) {
      paygateRubPerUsd = Number(PAYGATE_RUB_PER_USD_STR)
      if (!Number.isFinite(paygateRubPerUsd) || paygateRubPerUsd < 20 || paygateRubPerUsd > 300) {
        console.error(JSON.stringify({ reqId: requestId, stage: "config_error", error: "INVALID_PAYGATE_RATE" }))
        return error(safeErr(requestId, "CONFIGURATION_ERROR", "Exchange rate configuration invalid", 500))
      }
    } else {
      console.error(JSON.stringify({ reqId: requestId, stage: "config_error", error: "MISSING_PAYGATE_RUB_PER_USD" }))
      return error(safeErr(requestId, "CONFIGURATION_ERROR", "Exchange rate not configured", 500))
    }

    const authHeader = req.headers.get("Authorization") ?? ""

    const authClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY || SUPABASE_SERVICE_ROLE_KEY, {
      global: { headers: { Authorization: authHeader } },
    })

    const { data: { user }, error: authError } = await authClient.auth.getUser(
      authHeader.replace("Bearer ", "")
    )
    if (authError || !user) {
      console.log(JSON.stringify({ reqId: requestId, stage: "auth_failed", error: authError?.message || "no_user" }))
      return error(safeErr(requestId, "UNAUTHORIZED", "Authentication required", 401))
    }
    console.log(JSON.stringify({ reqId: requestId, stage: "auth_success", userId: user.id }))

    const adminClient = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY)

    const rawKey = req.headers.get("Idempotency-Key") || ""
    const idempotencyKey = rawKey.trim()

    if (!idempotencyKey || !isValidUUID(idempotencyKey)) {
      return error(safeErr(requestId, "INVALID_IDEMPOTENCY_KEY", "Idempotency-Key is required and must be a valid UUID v4", 400))
    }

    let body: Record<string, unknown>
    try {
      const parsed = await req.json()
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
        return error(safeErr(requestId, "INVALID_JSON", "Request body must be a JSON object", 400))
      }
      body = parsed as Record<string, unknown>
    } catch {
      return error(safeErr(requestId, "INVALID_JSON", "Malformed JSON request body", 400))
    }

    console.log(JSON.stringify({ reqId: requestId, stage: "body_validated" }))

    const rawAmount = body.amount
    const order_id = typeof body.order_id === "string" ? body.order_id : undefined

    // ---------- Idempotency check ----------
    console.log(JSON.stringify({ reqId: requestId, stage: "idempotency_lookup" }))
    const { data: existing, error: existingError } = await adminClient
      .from("paygate_payments")
      .select("id, status, payin_address, source_amount, source_currency, quoted_usdc_amount, exchange_rate, coin, network, expires_at, created_at, type, order_id")
      .eq("user_id", user.id)
      .eq("idempotency_key", idempotencyKey)
      .maybeSingle()

    if (existingError) {
      console.error(JSON.stringify({ reqId: requestId, stage: "idempotency_lookup", error: existingError }))
      return error(safeErr(requestId, "DATABASE_READ_FAILED", "Could not check previous payments", 500))
    }

    let retryPaymentRow: typeof existing | null = null
    if (existing) {
      const decision = classifyExistingPayment(existing, { orderId: order_id, rawAmount })
      if (decision.action === "error") {
        return error(safeErr(requestId, decision.code, decision.message, decision.status))
      }
      if (decision.action === "retry_wallet") {
        retryPaymentRow = existing
      } else {
        return sendJson({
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
          request_id: requestId,
        }, 200, requestId)
      }
    }

    // ---------- Validate amount ----------
    let sourceAmount: number
    let sourceCurrency = "RUB"
    let type: "order" | "deposit"

    if (order_id) {
      type = "order"
      console.log(JSON.stringify({ reqId: requestId, stage: "order_lookup", orderId: order_id }))
      const { data: order, error: orderError } = await adminClient
        .from("orders")
        .select("id, price, status, client_id, title")
        .eq("id", order_id)
        .single()

      if (orderError || !order) {
        return error(safeErr(requestId, "ORDER_NOT_FOUND", "Order not found", 404))
      }
      if (order.client_id !== user.id) {
        return error(safeErr(requestId, "ORDER_FORBIDDEN", "Only the client can pay for this order", 403))
      }
      if (order.status !== "created") {
        return error(safeErr(requestId, "ORDER_NOT_PAYABLE", "Order already paid or processed", 400))
      }
      sourceAmount = Number(order.price)
      if (!Number.isFinite(sourceAmount) || sourceAmount <= 0) {
        return error(safeErr(requestId, "INVALID_AMOUNT", "Invalid order price", 400))
      }
    } else {
      type = "deposit"
      sourceAmount = Number(rawAmount)
      if (!Number.isFinite(sourceAmount) || sourceAmount <= 0) {
        return error(safeErr(requestId, "INVALID_AMOUNT", "Amount must be positive", 400))
      }
    }

    // ---------- Server-side RUB -> USD conversion ----------
    const usdAmount = sourceAmount / paygateRubPerUsd
    if (usdAmount < 0.01) {
      return error(safeErr(requestId, "AMOUNT_BELOW_MINIMUM", "Amount too small after conversion", 400))
    }

    // ---------- PayGate info ----------
    console.log(JSON.stringify({ reqId: requestId, stage: "paygate_info_start", usdAmount }))
    const info = await fetchPayGateInfo(requestId)
    const minimum = info.minimum
    const paygateRate = info.rate
    console.log(JSON.stringify({ reqId: requestId, stage: "paygate_info_success", minimum, rate: paygateRate }))

    if (minimum > 0 && usdAmount < minimum) {
      return error(safeErr(requestId, "AMOUNT_BELOW_MINIMUM",
        "Minimum amount is " + minimum + " USDC (~" + Math.ceil(minimum * paygateRubPerUsd) + " RUB)", 400))
    }

    // ---------- PayGate convert ----------
    console.log(JSON.stringify({ reqId: requestId, stage: "paygate_convert_start" }))
    const conv = await fetchPayGateConvert(usdAmount, requestId)
    const refTotal = conv.value_coin
    console.log(JSON.stringify({ reqId: requestId, stage: "paygate_convert_success", refTotal }))

    // ---------- Reserve or reuse payment row BEFORE PayGate wallet ----------
    const now = new Date()
    const expiresAt = new Date(now.getTime() + PAYMENT_TTL_SECONDS * 1000).toISOString()

    let reservedId: string
    let reservedCreatedAt = now.toISOString()
    if (retryPaymentRow) {
      const { error: lockErr } = await adminClient
        .from("paygate_payments")
        .update({
          status: "creating",
          quoted_usdc_amount: refTotal,
          exchange_rate: paygateRubPerUsd,
          amount: refTotal,
          usd_amount: usdAmount,
        })
        .eq("id", retryPaymentRow.id)
      if (lockErr) {
        console.error(JSON.stringify({ reqId: requestId, stage: "database_retry_lock_failed", error: lockErr }))
        return error(safeErr(requestId, "DATABASE_UPDATE_FAILED", "Could not retry payment record", 500))
      }
      reservedId = retryPaymentRow.id
      reservedCreatedAt = retryPaymentRow.created_at || reservedCreatedAt
      console.log(JSON.stringify({ reqId: requestId, stage: "database_retry_reused", paymentId: reservedId }))
    } else {
      const reservePayload: Record<string, unknown> = {
        user_id: user.id,
        type,
        source_amount: sourceAmount,
        source_currency: sourceCurrency,
        quoted_usdc_amount: refTotal,
        exchange_rate: paygateRubPerUsd,
        amount: refTotal,
        usd_amount: usdAmount,
        status: "creating",
        idempotency_key: idempotencyKey,
      }
      if (order_id) {
        reservePayload.order_id = order_id
      }

      console.log(JSON.stringify({ reqId: requestId, stage: "database_insert_start" }))
      const { data: reserved, error: insertError } = await adminClient
        .from("paygate_payments")
        .insert(reservePayload)
        .select()
        .single()

      if (insertError || !reserved) {
        console.error(JSON.stringify({ reqId: requestId, stage: "database_insert_failed", error: insertError }))
        return error(safeErr(requestId, "DATABASE_INSERT_FAILED", "Could not create payment record", 500))
      }
      reservedId = reserved.id
      reservedCreatedAt = reserved.created_at || reservedCreatedAt
      console.log(JSON.stringify({ reqId: requestId, stage: "database_insert_success", paymentId: reservedId }))
    }

    // ---------- PayGate wallet (after row reserved) ----------
    const callbackUrl = buildPayGateCallbackUrl(SUPABASE_URL, reservedId)

    console.log(JSON.stringify({ reqId: requestId, stage: "paygate_wallet_start" }))
    let wallet: PayGateWallet
    try {
      wallet = await fetchPayGateWallet(refTotal, callbackUrl, requestId)
      console.log(JSON.stringify({ reqId: requestId, stage: "paygate_wallet_success", hasAddress: true, hasToken: true }))
    } catch (err: unknown) {
      const cause = err as { code: string; status?: number; ct?: string }
      console.error(JSON.stringify({ reqId: requestId, stage: "paygate_wallet_failed", code: cause.code, status: cause.status }))
      // Update reserved row to creation_failed
      await adminClient.from("paygate_payments").update({ status: "creation_failed" }).eq("id", reservedId).maybeSingle()
      return error(safeErr(requestId, "PAYGATE_WALLET_FAILED", "Payment wallet creation failed", 502))
    }

    // ---------- Update row with wallet details ----------
    console.log(JSON.stringify({ reqId: requestId, stage: "database_update_start" }))
    const updatePayload: Record<string, unknown> = {
      status: "pending",
      payin_address: wallet.address_in,
      ipn_token: wallet.ipn_token,
      callback_url: wallet.callback_url,
      coin: "usdc",
      network: "polygon",
      expires_at: expiresAt,
    }

    const { error: updateError } = await adminClient
      .from("paygate_payments")
      .update(updatePayload)
      .eq("id", reservedId)

    if (updateError) {
      console.error(JSON.stringify({ reqId: requestId, stage: "database_update_failed", error: updateError }))
      return error(safeErr(requestId, "DATABASE_UPDATE_FAILED", "Could not finalize payment record", 500))
    }
    console.log(JSON.stringify({ reqId: requestId, stage: "database_update_success" }))

    // ---------- Response ----------
    console.log(JSON.stringify({ reqId: requestId, stage: "response_success" }))
    return sendJson({
      id: reservedId,
      payin_address: wallet.address_in,
      source_amount: sourceAmount,
      source_currency: sourceCurrency,
      quoted_usdc_amount: refTotal,
      exchange_rate: paygateRubPerUsd,
      coin: "USDC",
      network: "Polygon",
      expires_at: expiresAt,
      created_at: reservedCreatedAt,
      existing: !!retryPaymentRow,
      request_id: requestId,
    }, 200, requestId)

  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    const stack = err instanceof Error ? err.stack : undefined
    const errName = err instanceof Error ? err.name : typeof err
    console.error(JSON.stringify({
      reqId: requestId,
      stage: "unhandled_error",
      errorName: errName,
      message,
      stack: stack?.split("\n").slice(0, 10).join("\\n"),
    }))
    return error(safeErr(requestId, "INTERNAL_ERROR", "Internal server error", 500))
  }
})

function generateUUID(): string {
  const bytes = new Uint8Array(16)
  crypto.getRandomValues(bytes)
  bytes[6] = (bytes[6] & 0x0f) | 0x40
  bytes[8] = (bytes[8] & 0x3f) | 0x80
  const hex = Array.from(bytes).map(b => b.toString(16).padStart(2, "0")).join("")
  return hex.slice(0, 8) + "-" + hex.slice(8, 12) + "-" + hex.slice(12, 16) + "-" + hex.slice(16, 20) + "-" + hex.slice(20)
}
