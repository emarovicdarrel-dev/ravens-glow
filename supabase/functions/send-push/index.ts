// Supabase Edge Function: sends push notifications through Firebase Cloud Messaging.
// Called only by the database (order changes and announcements), never directly by the app.
// Secrets: PUSH_WEBHOOK_SECRET, FCM_SERVICE_ACCOUNT (the Firebase service account JSON).
// Optional secrets: ADMIN_EMAIL and RESEND_API_KEY (email copy of new-order alerts), STORE_NAME.
// Deploy with JWT verification turned OFF; the shared secret protects this function.
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)
const PUSH_SECRET = Deno.env.get('PUSH_WEBHOOK_SECRET') ?? ''
const SA_JSON = Deno.env.get('FCM_SERVICE_ACCOUNT') ?? ''
const STORE_NAME = Deno.env.get('STORE_NAME') ?? "Raven's glow"

const naira = (n: number | string) => '₦' + Number(n).toLocaleString('en-NG')

function b64url(input: string | ArrayBuffer): string {
  const bytes = typeof input === 'string' ? new TextEncoder().encode(input) : new Uint8Array(input)
  let s = ''
  bytes.forEach((b) => (s += String.fromCharCode(b)))
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

let cached: { token: string; exp: number } | null = null
async function fcmAccessToken(sa: any): Promise<string> {
  const now = Math.floor(Date.now() / 1000)
  if (cached && cached.exp - 60 > now) return cached.token
  const header = b64url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }))
  const claim = b64url(JSON.stringify({
    iss: sa.client_email, scope: 'https://www.googleapis.com/auth/firebase.messaging',
    aud: 'https://oauth2.googleapis.com/token', iat: now, exp: now + 3600,
  }))
  const pem = String(sa.private_key).replace(/-----[^-]+-----/g, '').replace(/\s+/g, '')
  const der = Uint8Array.from(atob(pem), (c) => c.charCodeAt(0))
  const key = await crypto.subtle.importKey('pkcs8', der, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['sign'])
  const sig = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', key, new TextEncoder().encode(`${header}.${claim}`))
  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: `${header}.${claim}.${b64url(sig)}` }),
  })
  const j = await res.json()
  if (!j.access_token) throw new Error('Firebase sign-in failed: ' + JSON.stringify(j))
  cached = { token: j.access_token, exp: now + (j.expires_in ?? 3600) }
  return cached.token
}

async function push(tokens: string[], title: string, body: string, url: string): Promise<number> {
  if (!SA_JSON || tokens.length === 0) return 0
  const sa = JSON.parse(SA_JSON)
  const access = await fcmAccessToken(sa)
  let sent = 0
  const dead: string[] = []
  for (let i = 0; i < tokens.length; i += 20) {
    await Promise.all(tokens.slice(i, i + 20).map(async (token) => {
      const res = await fetch(`https://fcm.googleapis.com/v1/projects/${sa.project_id}/messages:send`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${access}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: {
            token, notification: { title, body }, data: { url },
            android: { priority: 'HIGH', notification: { channel_id: 'default' } },
          },
        }),
      })
      if (res.ok) { sent++; return }
      const j = await res.json().catch(() => null)
      const code = j?.error?.details?.find((d: any) => d.errorCode)?.errorCode
      // Only remove tokens Firebase says no longer exist.
      if (res.status === 404 || code === 'UNREGISTERED') dead.push(token)
      else console.error('FCM error', res.status, JSON.stringify(j))
    }))
  }
  if (dead.length) await sb.from('device_tokens').delete().in('token', dead)
  return sent
}

async function adminIds(): Promise<string[]> {
  const { data } = await sb.from('profiles').select('id').eq('role', 'admin')
  return (data ?? []).map((d: any) => d.id)
}
async function tokensFor(userIds: string[]): Promise<string[]> {
  if (userIds.length === 0) return []
  const { data } = await sb.from('device_tokens').select('token').in('user_id', userIds)
  return (data ?? []).map((d: any) => d.token)
}

async function emailAdmin(subject: string, text: string) {
  const key = Deno.env.get('RESEND_API_KEY')
  const to = Deno.env.get('ADMIN_EMAIL')
  if (!key || !to) return
  try {
    await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from: `${STORE_NAME} <onboarding@resend.dev>`, to: [to], subject, text }),
    })
  } catch (e) { console.error('Email failed', e) }
}

const statusMsg = (n: number, s: string): string => ({
  confirmed: `Your order #${n} is confirmed.`,
  packed: `Your order #${n} has been packed.`,
  out_for_delivery: `Your order #${n} is out for delivery.`,
  delivered: `Your order #${n} has been delivered. Thank you!`,
  cancelled: `Your order #${n} was cancelled.`,
} as Record<string, string>)[s] ?? ''

async function handleOrder(b: any) {
  const { data: o } = await sb.from('orders')
    .select('id,order_number,total,payment_method,payment_status,order_status,customer_id').eq('id', b.order_id).maybeSingle()
  if (!o) return
  const n = o.order_number as number
  const admins = await adminIds()

  // New pay-on-delivery order: tell the store owner now. Online orders are announced once paid.
  if (b.op === 'INSERT' && o.payment_method === 'cash_on_delivery') {
    const text = `${naira(o.total)} · pay on delivery`
    await push(await tokensFor(admins), `New order #${n}`, text, '/admin/orders')
    await emailAdmin(`New order #${n}`, `${text}\nOpen the Orders tab to view it.`)
  }

  const justPaid = b.op === 'UPDATE' && o.payment_method === 'online' && o.payment_status === 'paid' && b.old_payment_status !== 'paid'
  const statusChanged = b.op === 'UPDATE' && !!b.old_order_status && o.order_status !== b.old_order_status

  if (justPaid) {
    const text = `Order #${n} · ${naira(o.total)}`
    await push(await tokensFor(admins), 'Payment received', text, '/admin/orders')
    await emailAdmin('Payment received', `${text}\nOpen the Orders tab to view it.`)
  }

  let msg = statusChanged ? statusMsg(n, o.order_status) : ''
  if (justPaid && statusChanged && o.order_status === 'confirmed') msg = `Payment received. Your order #${n} is confirmed.`
  else if (justPaid && !msg) msg = `Payment received for order #${n}. Thank you!`
  if (msg) await push(await tokensFor([o.customer_id]), STORE_NAME, msg, `/order/${o.id}`)
}

async function handleBroadcast(b: any) {
  const { data: bc } = await sb.from('broadcasts').select('*').eq('id', b.broadcast_id).maybeSingle()
  if (!bc || bc.status !== 'pending') return
  try {
    if (!SA_JSON) throw new Error('Push service is not configured')
    const admins = new Set(await adminIds())
    const { data } = await sb.from('device_tokens').select('token,user_id')
    const tokens = (data ?? []).filter((d: any) => !admins.has(d.user_id)).map((d: any) => d.token)
    const sent = await push(tokens, bc.title, bc.body, bc.url || '/shop')
    await sb.from('broadcasts').update({ status: 'sent', sent_count: sent }).eq('id', bc.id)
  } catch (e) {
    await sb.from('broadcasts').update({ status: 'failed', error: String((e as Error).message ?? e).slice(0, 200) }).eq('id', bc.id)
  }
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return new Response('Method not allowed', { status: 405 })
  if (!PUSH_SECRET || req.headers.get('x-webhook-secret') !== PUSH_SECRET) return new Response('Unauthorized', { status: 401 })
  const body = await req.json().catch(() => null)
  if (!body) return new Response('Bad request', { status: 400 })
  try {
    if (body.type === 'order_event') await handleOrder(body)
    else if (body.type === 'broadcast') await handleBroadcast(body)
  } catch (e) {
    console.error('send-push error', e)
  }
  return new Response('OK', { status: 200 })
})
