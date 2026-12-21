import { useEffect, useRef, useState } from 'react'
import { Link, useLocation, useParams, useSearchParams } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { formatNaira, label } from '../lib/utils'
import { startPayment } from '../lib/paystack'
import { useAuth } from '../auth/AuthContext'

const WHATSAPP = import.meta.env.VITE_WHATSAPP_NUMBER
const STEPS = ['pending', 'confirmed', 'packed', 'out_for_delivery', 'delivered']

export default function OrderStatus() {
  const { id } = useParams()
  const { session } = useAuth()
  const location = useLocation()
  const [params] = useSearchParams()
  const [order, setOrder] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(location.state?.payError || '')
  const polls = useRef(0)

  async function load() {
    const { data } = await supabase
      .from('orders')
      .select('*, order_items(*, product_variants(products(slug))), delivery_zones(area_name), addresses(recipient,phone,street,city,state)')
      .eq('id', id).maybeSingle()
    setOrder(data); setLoading(false)
  }
  useEffect(() => { load() }, [id])

  // After a payment, wait for the server webhook to confirm it.
  const waiting = order && order.payment_method === 'online' && order.payment_status === 'unpaid' && params.get('paid')
  useEffect(() => {
    if (!waiting) return
    const t = setInterval(() => {
      polls.current += 1
      if (polls.current > 15) return clearInterval(t)
      load()
    }, 3000)
    return () => clearInterval(t)
  }, [waiting])

  async function payNow() {
    setError('')
    try {
      await startPayment({
        email: session.user.email, order,
        onSuccess: () => { polls.current = 0; window.location.hash = `#/order/${id}?paid=1`; load() },
        onClose: () => {},
      })
    } catch (e) { setError(e.message) }
  }

  if (loading) return <p className="sf-muted">Loading…</p>
  if (!order) return <p>Order not found. <Link to="/account">Back to account</Link></p>

  const cancelled = order.order_status === 'cancelled'
  const addr = order.delivery_address || order.addresses
  const stepIdx = STEPS.indexOf(order.order_status)
  const canPay = order.payment_method === 'online' && order.payment_status === 'unpaid' && order.order_status === 'pending'

  return (
    <>
      <h1 className="sf-h1">Order #{order.order_number}</h1>
      <div className="sf-box">
        {cancelled
          ? <div className="sf-error">This order was cancelled.</div>
          : <ol className="sf-steps">
              {STEPS.map((s, i) => <li key={s} className={i <= stepIdx ? 'done' : ''}>{label(s)}</li>)}
            </ol>}
        <p className="small">
          Payment: <strong>{label(order.payment_method)}</strong> · <strong>{label(order.payment_status)}</strong>
        </p>
        {waiting && <div className="sf-ok">Confirming your payment… this usually takes a few seconds.</div>}
        {order.payment_status === 'paid' && <div className="sf-ok">Payment received. Thank you!</div>}
        {error && <div className="sf-error">{error}</div>}
        {canPay && <button className="sf-btn sf-btn-primary" onClick={payNow}>Pay {formatNaira(order.total)} now</button>}
        {canPay && <p className="sf-muted small">Unpaid online orders are released automatically after a short time.</p>}
      </div>

      <div className="sf-box">
        <h2 className="sf-h3">Items</h2>
        {order.order_items.map((it) => (
          <div className="sf-row small" key={it.id}>
            <span>{it.quantity} × {it.product_name} {(it.size || it.colour) && `(${[it.size, it.colour].filter(Boolean).join(', ')})`}{order.order_status === 'delivered' && it.product_variants?.products?.slug && <> · <Link to={`/product/${it.product_variants.products.slug}`} className="sf-link-btn">Write a review</Link></>}</span>
            <span>{formatNaira(it.unit_price * it.quantity)}</span>
          </div>
        ))}
        <div className="sf-row small"><span>Delivery ({order.delivery_zones?.area_name})</span><span>{formatNaira(order.delivery_fee)}</span></div>
        <div className="sf-row sf-total"><span>Total</span><strong>{formatNaira(order.total)}</strong></div>
        {addr && (
          <p className="small sf-muted">Deliver to: {addr.recipient}, {addr.street}, {addr.city}, {addr.state} · {addr.phone}</p>
        )}
        {WHATSAPP && !['delivered', 'cancelled'].includes(order.order_status) && (
          <p className="small"><a className="sf-link-btn" target="_blank" rel="noreferrer" href={`https://wa.me/${WHATSAPP}?text=${encodeURIComponent(`Hello, I would like to change the delivery address for order #${order.order_number}.`)}`}>Need to change the address? Message us on WhatsApp</a></p>
        )}
      </div>
      <Link to="/shop" className="sf-btn sf-btn-dark">Continue shopping</Link>
    </>
  )
}
