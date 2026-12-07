import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { esc, safeUrl, plural } from '../docs/js/utils.js'
import { TAVERN_PROJECT_TTL_MS, isTavernProjectExpired } from '../docs/js/api.js'
import {
  buildPayGateCallbackUrl,
  isValidUUID,
  constantTimeEqual,
  classifyExistingPayment,
  parseCoinAndNetwork,
  parsePayGateWebhookParams,
} from '../supabase/functions/_shared/paygate.ts'

test('esc escapes HTML meta-characters cleanly', () => {
  assert.equal(esc('<script>"a"&\'b\'</script>'), '&lt;script&gt;&quot;a&quot;&amp;&#39;b&#39;&lt;/script&gt;')
  assert.equal(esc(null), '')
  assert.equal(esc(42), '42')
})

test('safeUrl blocks XSS vectors and permits safe URLs and data media', () => {
  assert.equal(safeUrl('javascript:alert(1)'), '')
  assert.equal(safeUrl('JaVaScRiPt:alert(1)'), '')
  assert.equal(safeUrl('data:text/html,<script>alert(1)</script>'), '')
  assert.equal(safeUrl('data:image/svg+xml;base64,PHN2Zz4='), '')
  assert.equal(safeUrl('vbscript:msgbox(1)'), '')
  assert.equal(safeUrl('//evil.example/x.png'), '')

  assert.equal(safeUrl('https://shilot.xyz/avatar.png'), 'https://shilot.xyz/avatar.png')
  assert.equal(safeUrl('/icons/logo.png'), '/icons/logo.png')
  assert.equal(safeUrl('./icons/logo.png'), './icons/logo.png')
  assert.equal(
    safeUrl('data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAAB'),
    'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAAB'
  )
  assert.equal(
    safeUrl('data:audio/webm;base64,GkXfo59ChoEBQveBAULygQRC84EIQoKEd2VibQ=='),
    'data:audio/webm;base64,GkXfo59ChoEBQveBAULygQRC84EIQoKEd2VibQ=='
  )
})

test('plural selects Russian word forms accurately', () => {
  const forms = ['проект', 'проекта', 'проектов']
  assert.equal(plural(0, forms), 'проектов')
  assert.equal(plural(1, forms), 'проект')
  assert.equal(plural(2, forms), 'проекта')
  assert.equal(plural(5, forms), 'проектов')
  assert.equal(plural(11, forms), 'проектов')
  assert.equal(plural(21, forms), 'проект')
  assert.equal(plural(24, forms), 'проекта')
})

test('isTavernProjectExpired detects closed and 7-day-old projects', () => {
  const now = 1_780_000_000_000
  assert.equal(isTavernProjectExpired({ status: 'open', createdAt: now - 1000 }, now), false)
  assert.equal(
    isTavernProjectExpired({ status: 'open', createdAt: now - TAVERN_PROJECT_TTL_MS - 1 }, now),
    true
  )
  assert.equal(
    isTavernProjectExpired({ status: 'closed', createdAt: now - 1000 }, now),
    true
  )
})

test('PayGate helpers: callback URL, UUID, constantTimeEqual, coin parser', () => {
  const id = '123e4567-e89b-42d3-a456-426614174000'
  assert.equal(isValidUUID(id), true)
  assert.equal(isValidUUID('not-a-uuid'), false)

  assert.equal(
    buildPayGateCallbackUrl('https://abc.supabase.co/', id),
    `https://abc.supabase.co/functions/v1/paygate-webhook?payment_id=${id}`
  )

  assert.equal(constantTimeEqual('secret-token', 'secret-token'), true)
  assert.equal(constantTimeEqual('secret-token', 'secret-tokeN'), false)
  assert.equal(constantTimeEqual('short', 'longer'), false)

  assert.deepEqual(parseCoinAndNetwork('polygon_usdc'), { coin: 'usdc', network: 'polygon' })
  assert.deepEqual(parseCoinAndNetwork('USDC', 'POLYGON'), { coin: 'usdc', network: 'polygon' })
  assert.deepEqual(parseCoinAndNetwork('usdt'), { coin: 'usdt', network: '' })
})

test('PayGate classifyExistingPayment prevents null payin_address 200 reuse', () => {
  const now = 1_780_000_000_000
  assert.deepEqual(
    classifyExistingPayment({ id: 'p1', status: 'pending', payin_address: '0x123' }, { nowMs: now }),
    { action: 'return_existing' }
  )
  assert.deepEqual(
    classifyExistingPayment({ id: 'p2', status: 'creation_failed', payin_address: null }, { nowMs: now }),
    { action: 'retry_wallet', paymentId: 'p2' }
  )
  assert.equal(
    classifyExistingPayment(
      { id: 'p3', status: 'creating', payin_address: null, created_at: new Date(now - 5_000).toISOString() },
      { nowMs: now }
    ).action,
    'error'
  )
  assert.deepEqual(
    classifyExistingPayment(
      { id: 'p4', status: 'creating', payin_address: null, created_at: new Date(now - 60_000).toISOString() },
      { nowMs: now }
    ),
    { action: 'retry_wallet', paymentId: 'p4' }
  )
})

test('PayGate parsePayGateWebhookParams handles PayGate Crypto fields accurately', () => {
  const url = new URL(
    'https://x.supabase.co/functions/v1/paygate-webhook?payment_id=123e4567-e89b-42d3-a456-426614174000&address_in=0xabc&value_coin=12.5&coin=polygon_usdc&txid_in=0xtx1&pending=0'
  )
  const parsed = parsePayGateWebhookParams(Object.fromEntries(url.searchParams.entries()))
  assert.equal(parsed.paymentId, '123e4567-e89b-42d3-a456-426614174000')
  assert.equal(parsed.addressIn, '0xabc')
  assert.equal(parsed.actualValue, 12.5)
  assert.equal(parsed.coin, 'usdc')
  assert.equal(parsed.network, 'polygon')
  assert.equal(parsed.txid, '0xtx1')
  assert.equal(parsed.effectiveStatus, 'paid')
  assert.equal(parsed.confirmations, 1)

  const pendingUrl = new URL(
    'https://x.supabase.co/functions/v1/paygate-webhook?address_in=0xabc&value_coin=12.5&pending=1'
  )
  assert.equal(
    parsePayGateWebhookParams(Object.fromEntries(pendingUrl.searchParams.entries())).effectiveStatus,
    'pending'
  )

  const emptyConfirmUrl = new URL(
    'https://x.supabase.co/functions/v1/paygate-webhook?address_in=0xabc&value_coin=12.5&txid_in=0xtx1'
  )
  const emptyParsed = parsePayGateWebhookParams(Object.fromEntries(emptyConfirmUrl.searchParams.entries()))
  assert.equal(emptyParsed.confirmations, 0)
})

test('Security & build invariants hold across HTML, CSP, and chat', () => {
  const indexHtml = readFileSync('docs/index.html', 'utf-8')
  const serverPy = readFileSync('docs/server.py', 'utf-8')
  const vercelJson = readFileSync('vercel.json', 'utf-8')
  const uiJs = readFileSync('docs/js/ui.js', 'utf-8')
  const swJs = readFileSync('docs/sw.js', 'utf-8')

  assert.equal(indexHtml.includes('app-booting'), false)
  assert.equal(serverPy.includes('unsafe-eval'), false)
  assert.equal(vercelJson.includes('unsafe-eval'), false)
  assert.match(indexHtml, /@supabase\/supabase-js@2\.110\.8/)
  assert.match(indexHtml, /integrity="sha384-/)
  assert.equal(uiJs.includes('id="chatForm" onsubmit='), false)

  const verMatch = indexHtml.match(/bundle\.css\?v=(\d+)/)
  assert.ok(verMatch, 'bundle.css version param present')
  assert.ok(indexHtml.includes(`app.min.js?v=${verMatch[1]}`), 'app.min.js version matches bundle.css')
  assert.ok(swJs.includes("'./css/bundle.css'"), 'sw.js precaches bundle.css')
})
