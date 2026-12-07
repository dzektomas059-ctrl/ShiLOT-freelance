export interface ExistingPaymentRow {
  id: string
  status: string
  payin_address?: string | null
  order_id?: string | null
  source_amount?: number | string | null
  created_at?: string | null
}

export type IdempotencyDecision =
  | { action: "return_existing" }
  | { action: "retry_wallet"; paymentId: string }
  | { action: "error"; code: "IDEMPOTENCY_CONFLICT" | "PAYMENT_IN_PROGRESS"; status: number; message: string }

const STALE_CREATING_MS = 30_000

export function buildPayGateCallbackUrl(supabaseUrl: string, paymentId: string): string {
  const base = String(supabaseUrl || "").replace(/\/+$/, "")
  return `${base}/functions/v1/paygate-webhook?payment_id=${encodeURIComponent(paymentId)}`
}

export function isValidUUID(s: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(s || ""))
}

export function constantTimeEqual(a: string, b: string): boolean {
  const sa = String(a || "")
  const sb = String(b || "")
  const maxLen = Math.max(sa.length, sb.length)
  let result = sa.length ^ sb.length
  for (let i = 0; i < maxLen; i++) {
    const ca = i < sa.length ? sa.charCodeAt(i) : 0
    const cb = i < sb.length ? sb.charCodeAt(i) : 0
    result |= ca ^ cb
  }
  return result === 0
}

export function classifyExistingPayment(
  existing: ExistingPaymentRow,
  opts: { orderId?: string | null; rawAmount?: unknown; nowMs?: number } = {},
): IdempotencyDecision {
  if (existing.status === "expired") {
    return {
      action: "error",
      code: "IDEMPOTENCY_CONFLICT",
      status: 400,
      message: "Idempotency key expired, use a new key",
    }
  }

  if (opts.orderId && existing.order_id !== opts.orderId) {
    return {
      action: "error",
      code: "IDEMPOTENCY_CONFLICT",
      status: 409,
      message: "Idempotency key already used for a different order",
    }
  }

  if (
    opts.rawAmount !== undefined &&
    opts.rawAmount !== null &&
    opts.rawAmount !== "" &&
    existing.source_amount !== undefined &&
    existing.source_amount !== null &&
    Number(existing.source_amount) !== Number(opts.rawAmount)
  ) {
    return {
      action: "error",
      code: "IDEMPOTENCY_CONFLICT",
      status: 409,
      message: "Idempotency key already used for a different amount",
    }
  }

  if (existing.status === "creation_failed") {
    return { action: "retry_wallet", paymentId: existing.id }
  }

  if (existing.status === "creating") {
    const nowMs = opts.nowMs ?? Date.now()
    const createdMs = existing.created_at ? Date.parse(existing.created_at) : NaN
    if (Number.isFinite(createdMs) && nowMs - createdMs > STALE_CREATING_MS) {
      return { action: "retry_wallet", paymentId: existing.id }
    }
    return {
      action: "error",
      code: "PAYMENT_IN_PROGRESS",
      status: 409,
      message: "Payment creation already in progress, please retry shortly",
    }
  }

  if (!existing.payin_address) {
    return {
      action: "error",
      code: "PAYMENT_IN_PROGRESS",
      status: 409,
      message: "Payment address is not available yet, please retry",
    }
  }

  return { action: "return_existing" }
}

export interface ParsedWebhookPayload {
  paymentId: string
  addressIn: string
  txid: string
  rawValue: string
  actualValue: number
  valueValid: boolean
  coin: string
  network: string
  ipnToken: string
  pgStatus: string
  effectiveStatus: string
  isPending: boolean
  confirmations: number
  confirmationsValid: boolean
}

export function parseCoinAndNetwork(
  rawCoin?: unknown,
  rawNetwork?: unknown,
): { coin: string; network: string } {
  let coin = String(rawCoin ?? "").trim().toLowerCase()
  let network = String(rawNetwork ?? "").trim().toLowerCase()

  if (coin && !network && (coin.includes("_") || coin.includes("/"))) {
    const sep = coin.includes("/") ? "/" : "_"
    const parts = coin.split(sep).filter(Boolean)
    if (parts.length >= 2) {
      network = parts[0]
      coin = parts.slice(1).join(sep)
    }
  }
  return { coin, network }
}

export function parsePayGateWebhookParams(
  params: Record<string, unknown>,
  queryPaymentId = "",
): ParsedWebhookPayload {
  const paymentIdRaw = String(params.payment_id ?? queryPaymentId ?? "").trim()
  const paymentId = isValidUUID(paymentIdRaw) ? paymentIdRaw : ""
  const addressIn = String(params.address_in ?? params.address ?? "").trim()
  const txid = String(params.txid_in ?? params.txid_out ?? params.txid ?? "").trim()

  const valueSource = params.value_coin !== undefined && params.value_coin !== null && params.value_coin !== ""
    ? params.value_coin
    : params.value
  const rawValue = valueSource !== undefined && valueSource !== null ? String(valueSource).trim() : ""
  const actualValue = rawValue !== "" ? Number(rawValue) : 0
  const valueValid = Number.isFinite(actualValue) && actualValue >= 0

  const { coin, network } = parseCoinAndNetwork(params.coin, params.network)
  const ipnToken = String(params.ipn_token ?? "").trim()

  const pendingVal = params.pending
  const pendingStr = String(pendingVal ?? "").trim().toLowerCase()
  const isPending = pendingVal === true || pendingVal === 1 || pendingStr === "1" || pendingStr === "true"
  const explicitNotPending = pendingVal === false || pendingVal === 0 || pendingStr === "0" || pendingStr === "false"

  const pgStatus = String(params.status ?? "").trim().toLowerCase()
  const effectiveStatus = pgStatus || (isPending ? "pending" : "paid")

  let confirmations = 0
  let confirmationsValid = true
  if (params.confirmations !== undefined && params.confirmations !== null && String(params.confirmations).trim() !== "") {
    confirmations = Number(params.confirmations)
    confirmationsValid = Number.isInteger(confirmations) && confirmations >= 0
  } else if (effectiveStatus === "paid" && explicitNotPending && txid) {
    // PayGate.to omits confirmations when pending=0 is explicitly sent for confirmed callback
    confirmations = 1
  }

  return {
    paymentId,
    addressIn,
    txid,
    rawValue,
    actualValue,
    valueValid,
    coin,
    network,
    ipnToken,
    pgStatus,
    effectiveStatus,
    isPending,
    confirmations,
    confirmationsValid,
  }
}
