// Supabase Edge Function: confirms Paystack payments.
// Secrets required: PAYSTACK_SECRET_KEY (SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are provided automatically).
// Deploy with "Enforce JWT verification" turned OFF, because Paystack does not send a Supabase JWT.
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const secret = Deno.env.get('PAYSTACK_SECRET_KEY') ?? ''
const supabase = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)

async function hmacSha512(key: string, body: string): Promise<string> {
  const enc = new TextEncoder()
  const cryptoKey = await crypto.subtle.importKey('raw', enc.encode(key), { name: 'HMAC', hash: 'SHA-512' }, false, ['sign'])
  const sig = await crypto.subtle.sign('HMAC', cryptoKey, enc.encode(body))
  return Array.from(new Uint8Array(sig)).map((b) => b.toString(16).padStart(2, '0')).join('')
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return new Response('Method not allowed', { status: 405 })
  if (!secret) return new Response('Server not configured', { status: 500 })

  const body = await req.text()
  const signature = req.headers.get('x-paystack-signature') ?? ''
  if (signature !== (await hmacSha512(secret, body))) return new Response('Invalid signature', { status: 401 })

  const event = JSON.parse(body)
  if (event.event !== 'charge.success') return new Response('Ignored', { status: 200 })

  const data = event.data
  const orderId = data?.metadata?.order_id
  if (!orderId) return new Response('No order reference', { status: 200 })

  const { data: order } = await supabase
    .from('orders').select('id,total,payment_status,order_status').eq('id', orderId).maybeSingle()
  if (!order) return new Response('Order not found', { status: 200 })

  // The amount and currency must match the order exactly.
  const paidKobo = Number(data.amount)
  const valid = data.currency === 'NGN' && paidKobo === Math.round(Number(order.total) * 100)

  await supabase.from('payments').upsert(
    {
      order_id: order.id, provider: 'paystack', provider_ref: data.reference,
      amount: paidKobo / 100, status: valid ? 'paid' : 'failed', raw_payload: event,
    },
    { onConflict: 'provider_ref' },
  )

  if (valid && order.payment_status !== 'paid') {
    await supabase.from('orders').update({
      payment_status: 'paid',
      ...(order.order_status === 'pending' ? { order_status: 'confirmed' } : {}),
    }).eq('id', order.id)
  }
  return new Response('OK', { status: 200 })
})
