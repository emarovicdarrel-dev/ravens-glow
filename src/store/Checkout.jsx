import { useEffect, useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { formatNaira } from '../lib/utils'
import { startPayment } from '../lib/paystack'
import { useAuth } from '../auth/AuthContext'
import { useCart } from './cart'
import useCartLines from './useCartLines'

const blankAddr = { recipient: '', phone: '', street: '', city: '', state: '' }

export default function Checkout() {
  const { session, loading: authLoading } = useAuth()
  const { clear } = useCart()
  const { lines, subtotal, loading, problem } = useCartLines()
  const navigate = useNavigate()

  const [addresses, setAddresses] = useState([])
  const [zones, setZones] = useState([])
  const [addressId, setAddressId] = useState('')
  const [zoneId, setZoneId] = useState('')
  const [method, setMethod] = useState('online')
  const [notes, setNotes] = useState('')
  const [addr, setAddr] = useState(blankAddr)
  const [showForm, setShowForm] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const user = session?.user

  useEffect(() => {
    if (!user) return
    supabase.from('addresses').select('*').eq('customer_id', user.id).order('created_at', { ascending: false })
      .then(({ data }) => {
        setAddresses(data || [])
        if (data?.length) setAddressId(data[0].id)
        else setShowForm(true)
      })
    supabase.from('delivery_zones').select('id,area_name,fee').eq('is_active', true).order('area_name')
      .then(({ data }) => setZones(data || []))
  }, [user?.id])

  if (authLoading) return <p className="sf-muted">Loading…</p>
  if (!session) return <Navigate to="/account/login" state={{ from: '/checkout' }} replace />
  if (!loading && lines.length === 0) return <Navigate to="/cart" replace />

  const zone = zones.find((z) => z.id === zoneId)
  const fee = Number(zone?.fee || 0)
  const total = subtotal + fee
  const setA = (k) => (e) => setAddr((a) => ({ ...a, [k]: e.target.value }))

  async function saveAddress(e) {
    e.preventDefault()
    setError('')
    const { data, error } = await supabase.from('addresses')
      .insert({ ...addr, customer_id: user.id }).select().single()
    if (error) return setError(error.message)
    setAddresses((a) => [data, ...a]); setAddressId(data.id); setShowForm(false); setAddr(blankAddr)
  }

  async function placeOrder() {
    setBusy(true); setError('')
    try {
      if (!addressId) throw new Error('Please select or add a delivery address.')
      if (!zoneId) throw new Error('Please choose a delivery area.')

      // Sync the local cart to the database so the server prices the order.
      const del = await supabase.from('cart_items').delete().eq('customer_id', user.id)
      if (del.error) throw del.error
      const ins = await supabase.from('cart_items').insert(
        lines.map((l) => ({ customer_id: user.id, variant_id: l.variantId, quantity: l.qty }))
      )
      if (ins.error) throw ins.error

      const { data: orderId, error } = await supabase.rpc('place_order', {
        p_address_id: addressId, p_zone_id: zoneId, p_payment_method: method, p_notes: notes.trim() || null,
      })
      if (error) throw error
      clear()

      if (method === 'online') {
        const { data: order, error: oe } = await supabase.from('orders').select('id,order_number,total').eq('id', orderId).single()
        if (oe) throw oe
        try {
          await startPayment({
            email: user.email, order,
            onSuccess: () => navigate(`/order/${orderId}?paid=1`),
            onClose: () => navigate(`/order/${orderId}`),
          })
        } catch (payErr) {
          navigate(`/order/${orderId}`, { state: { payError: payErr.message } })
        }
      } else {
        navigate(`/order/${orderId}`)
      }
    } catch (err) {
      setError(err.message || 'Could not place the order.')
      setBusy(false)
    }
  }

  return (
    <>
      <h1 className="sf-h1">Checkout</h1>

      <section className="sf-box">
        <h2 className="sf-h3">Delivery address</h2>
        {addresses.map((a) => (
          <label className="sf-radio" key={a.id}>
            <input type="radio" name="addr" checked={addressId === a.id} onChange={() => setAddressId(a.id)} />
            <span>{a.recipient}, {a.street}, {a.city}, {a.state}<br /><span className="sf-muted small">{a.phone}</span></span>
          </label>
        ))}
        {!showForm && <button className="sf-link-btn" onClick={() => setShowForm(true)}>+ Add new address</button>}
        {showForm && (
          <form onSubmit={saveAddress} className="sf-form">
            <input className="sf-input" placeholder="Recipient name" value={addr.recipient} onChange={setA('recipient')} required />
            <input className="sf-input" placeholder="Phone number" value={addr.phone} onChange={setA('phone')} required />
            <input className="sf-input" placeholder="Street address" value={addr.street} onChange={setA('street')} required />
            <div className="sf-two">
              <input className="sf-input" placeholder="City / Town" value={addr.city} onChange={setA('city')} required />
              <input className="sf-input" placeholder="State" value={addr.state} onChange={setA('state')} required />
            </div>
            <button className="sf-btn sf-btn-dark">Save address</button>
          </form>
        )}
      </section>

      <section className="sf-box">
        <h2 className="sf-h3">Delivery area</h2>
        <select className="sf-input" value={zoneId} onChange={(e) => setZoneId(e.target.value)}>
          <option value="">Select area…</option>
          {zones.map((z) => <option key={z.id} value={z.id}>{z.area_name} ({formatNaira(z.fee)})</option>)}
        </select>
      </section>

      <section className="sf-box">
        <h2 className="sf-h3">Payment</h2>
        <label className="sf-radio"><input type="radio" name="pay" checked={method === 'online'} onChange={() => setMethod('online')} />
          <span>Pay online (card, bank transfer, USSD)</span></label>
        <label className="sf-radio"><input type="radio" name="pay" checked={method === 'cash_on_delivery'} onChange={() => setMethod('cash_on_delivery')} />
          <span>Pay on delivery</span></label>
        <textarea className="sf-input" rows="2" placeholder="Order note (optional)" value={notes} onChange={(e) => setNotes(e.target.value)} />
      </section>

      <section className="sf-summary">
        {lines.map((l) => (
          <div className="sf-row small" key={l.variantId}>
            <span>{l.qty} × {l.v.products.name} {[l.v.size, l.v.colour].filter(Boolean).length > 0 && `(${[l.v.size, l.v.colour].filter(Boolean).join(', ')})`}</span>
            <span>{formatNaira(l.price * l.qty)}</span>
          </div>
        ))}
        <div className="sf-row"><span>Subtotal</span><span>{formatNaira(subtotal)}</span></div>
        <div className="sf-row"><span>Delivery</span><span>{zone ? formatNaira(fee) : '—'}</span></div>
        <div className="sf-row sf-total"><span>Total</span><strong>{formatNaira(total)}</strong></div>
        {problem && <div className="sf-error">Some items are no longer available in the quantity selected. <Link to="/cart">Review cart</Link></div>}
        {error && <div className="sf-error">{error}</div>}
        <button className="sf-btn sf-btn-primary sf-block" disabled={busy || problem} onClick={placeOrder}>
          {busy ? 'Placing order…' : method === 'online' ? 'Place order and pay' : 'Place order'}
        </button>
      </section>
    </>
  )
}
