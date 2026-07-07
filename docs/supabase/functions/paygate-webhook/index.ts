import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from "https://esm.sh/@supabase/supabase-js@2"

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

const POLYGON_RPC_URL = "https://polygon-rpc.com"
const USDC_CONTRACT_ADDRESS = "0x3c499c542cef5a3811e1192ce70d8cc03d5c3359"
const ADMIN_WALLET = "0xe9ef98221e8b8d28db40d4245e08920ffe3617c9".toLowerCase()
const TRANSFER_TOPIC = "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef"

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? ''
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    const supabase = createClient(supabaseUrl, supabaseServiceKey)

    const body = await req.json()
    const { tx_id, custom_deposit_id } = body

    if (!tx_id) {
      return new Response(JSON.stringify({ error: "Missing transaction ID (tx_id)" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" }
      })
    }

    if (!custom_deposit_id) {
      return new Response(JSON.stringify({ error: "Missing deposit ID (custom_deposit_id)" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" }
      })
    }

    const { data: deposit, error: depError } = await supabase
      .from('deposits')
      .select('*')
      .eq('id', custom_deposit_id)
      .single()

    if (depError || !deposit) {
      return new Response(JSON.stringify({ error: "Deposit record not found" }), {
        status: 404,
        headers: { ...corsHeaders, "Content-Type": "application/json" }
      })
    }

    if (deposit.status !== 'pending') {
      return new Response(JSON.stringify({ message: "Deposit already processed" }), {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" }
      })
    }

    const rpcResponse = await fetch(POLYGON_RPC_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        jsonrpc: "2.0",
        method: "eth_getTransactionReceipt",
        params: [tx_id],
        id: 1
      })
    })

    const rpcData = await rpcResponse.json()
    const receipt = rpcData.result

    if (!receipt) {
      return new Response(JSON.stringify({ error: "Transaction receipt not found in blockchain" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" }
      })
    }

    if (receipt.status !== "0x1") {
      return new Response(JSON.stringify({ error: "Transaction failed on blockchain" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" }
      })
    }

    let validTransferFound = false
    let actualAmount = 0

    for (const log of receipt.logs) {
      const isUsdcContract = log.address.toLowerCase() === USDC_CONTRACT_ADDRESS.toLowerCase()
      const isTransferEvent = log.topics[0] === TRANSFER_TOPIC

      if (isUsdcContract && isTransferEvent) {
        const receiverAddress = "0x" + log.topics[2].slice(26).toLowerCase()

        if (receiverAddress === ADMIN_WALLET) {
          const valueHex = log.data
          const rawAmount = parseInt(valueHex, 16)
          actualAmount = rawAmount / 1000000
          validTransferFound = true
          break
        }
      }
    }

    if (!validTransferFound) {
      return new Response(JSON.stringify({ error: "Transaction recipient or token is incorrect" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" }
      })
    }

    if (actualAmount < deposit.amount * 0.99) {
      return new Response(JSON.stringify({ error: "Transaction amount mismatch" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" }
      })
    }

    await supabase
      .from('deposits')
      .update({
        status: 'completed',
        tx_id: tx_id,
        updated_at: new Date().toISOString()
      })
      .eq('id', custom_deposit_id)

    const { error: balanceError } = await supabase.rpc('increment_user_balance', {
      user_id_arg: deposit.user_id,
      amount_arg: actualAmount
    })

    if (balanceError) {
      throw balanceError
    }

    return new Response(JSON.stringify({ success: true, actualAmount }), {
      status: 200,
      headers: { ...corsHeaders, "Content-Type": "application/json" }
    })

  } catch (err) {
    return new Response(JSON.stringify({ error: err.message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" }
    })
  }
})
