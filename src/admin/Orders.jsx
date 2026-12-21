import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { formatNaira, label, whatsappLink } from '../lib/utils'
import { STORE } from '../config'

const STATUSES = ['pending', 'confirmed', 'packed', 'out_for_delivery', 'delivered', 'cancelled']
const PAYMENT = ['unpaid', 'paid', 'failed', 'refunded']
const line = (a) => (a ? `${a.street}, ${a.city}, ${a.state}` : '')

function AddressEditor({ order, addr, onDone, onCancel }) {
  const [f, setF] = useState({ recipient: addr?.recipient || '', phone: addr?.phone || '', street: addr?.street || '', city: addr?.city || '', state: addr?.state || '' })
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }))

  async function save(e) {
    e.preventDefault()
    setBusy(true); setError('')
    const { error } = await supabase.rpc('admin_update_order_address', {
      p_order_id: order.id, p_recipient: f.recipient, p_phone: f.phone, p_street: f.street,
      p_city: f.city, p_state: f.state, p_reason: reason.trim() || null,
    })
    if (error) { setError(error.message); setBusy(false) } else onDone()
  }

  return (
    <form className="card" onSubmit={save}>
      <h2>Edit this order's delivery address</h2>
      <p className="muted small">This changes the address on this order only. The customer's saved addresses are not touched, and they are told about the change in their inbox. Confirm with the customer first.</p>
      <div className="grid2">
        <label className="field"><span>Recipient</span><input value={f.recipient} onChange={set('recipient')} required /></label>
        <label className="field"><span>Phone</span><input value={f.phone} onChange={set('phone')} required /></label>
      </div>
      <label className="field"><span>Street address</span><input value={f.street} onChange={set('street')} required /></label>
      <div className="grid2">
        <label className="field"><span>City / Town</span><input value={f.city} onChange={set('city')} required /></label>
        <label className="field"><span>State</span><input value={f.state} onChange={set('state')} required /></label>
      </div>
      <label className="field"><span>Reason (kept in the record)</span>
        <input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. Customer called to correct the street" /></label>
      {error && <div className="error">{error}</div>}
      <div className="actions">
        <button className="btn btn-primary" disabled={busy}>{busy ? 'Saving…' : 'Save address'}</button>
        <button type="button" className="btn btn-ghost" onClick={onCancel}>Cancel</button>
      </div>
    </form>
  )
}

export default function Orders() {
  const [orders, setOrders] = useState([])
  const [filter, setFilter] = useState('all')
  const [open, setOpen] = useState(null)
  const [editing, setEditing] = useState(null)
  const [events, setEvents] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  async function load() {
    let q = supabase
      .from('orders')
      .select('*, profiles(full_name,phone), addresses(recipient,phone,street,city,state), delivery_zones(area_name), order_items(*)')
      .order('created_at', { ascending: false })
      .limit(100)
    if (filter !== 'all') q = q.eq('order_status', filter)
    const { data, error } = await q
    if (error) setError(error.message)
    else setOrders(data)
    setLoading(false)
  }
  useEffect(() => { setLoading(true); load() }, [filter])

  async function loadEvents(id) {
    const { data } = await supabase.from('order_events').select('*').eq('order_id', id).order('created_at', { ascending: false })
    setEvents(data || [])
  }
  useEffect(() => { if (open) loadEvents(open); else setEvents([]) }, [open])

  async function update(order, patch) {
    setError('')
    const { error } = await supabase.from('orders').update(patch).eq('id', order.id)
    if (error) setError(error.message)
    else load()
  }

  function changeStatus(order, status) {
    if (status === 'cancelled' && !window.confirm('Cancel this order? Stock will be returned. This cannot be undone.')) return
    update(order, { order_status: status })
  }

  return (
    <>
      <div className="page-head"><h1>Orders</h1></div>
      <div className="chips">
        {['all', ...STATUSES].map((s) => (
          <button key={s} className={`chip ${filter === s ? 'active' : ''}`} onClick={() => setFilter(s)}>{label(s)}</button>
        ))}
      </div>

      {error && <div className="error">{error}</div>}
      {loading && <p className="muted">Loading…</p>}
      {!loading && orders.length === 0 && <p className="muted">No orders found.</p>}

      <div className="list">
        {orders.map((o) => {
          const a = o.delivery_address || o.addresses
          const customer = a?.recipient || o.profiles?.full_name || 'Customer'
          const phone = a?.phone || o.profiles?.phone
          const isOpen = open === o.id
          const locked = ['delivered', 'cancelled'].includes(o.order_status)
          return (
            <div className="card" key={o.id}>
              <div className="order-head" onClick={() => { setOpen(isOpen ? null : o.id); setEditing(null) }}>
                <div>
                  <strong>#{o.order_number}</strong> · {customer}
                  <div className="muted small">{new Date(o.created_at).toLocaleString()}</div>
                </div>
                <div className="right">
                  <strong>{formatNaira(o.total)}</strong>
                  <div><span className={`badge st-${o.order_status}`}>{label(o.order_status)}</span></div>
                </div>
              </div>

              {isOpen && (
                <div className="order-body">
                  <ul className="plain">
                    {o.order_items.map((it) => (
                      <li key={it.id}>
                        {it.quantity} × {it.product_name}
                        {(it.size || it.colour) && <span className="muted"> ({[it.size, it.colour].filter(Boolean).join(', ')})</span>}
                        <span className="right-text">{formatNaira(it.unit_price * it.quantity)}</span>
                      </li>
                    ))}
                    <li className="muted">Delivery ({o.delivery_zones?.area_name})<span className="right-text">{formatNaira(o.delivery_fee)}</span></li>
                  </ul>

                  {a && (
                    <p className="small">
                      <strong>Deliver to:</strong> {a.recipient}, {line(a)}<br />
                      <strong>Phone:</strong> {a.phone}
                    </p>
                  )}
                  {a && !locked && editing !== o.id && (
                    <button className="btn btn-ghost btn-sm" onClick={() => setEditing(o.id)}>Edit delivery address</button>
                  )}
                  {editing === o.id && (
                    <AddressEditor order={o} addr={a}
                      onDone={() => { setEditing(null); load(); loadEvents(o.id) }}
                      onCancel={() => setEditing(null)} />
                  )}
                  {events.length > 0 && (
                    <div className="small muted">
                      <strong>Address changes</strong>
                      {events.map((ev) => (
                        <div key={ev.id}>
                          {new Date(ev.created_at).toLocaleString()}: {line(ev.old_value)} → {line(ev.new_value)}{ev.note ? ` (${ev.note})` : ''}
                        </div>
                      ))}
                    </div>
                  )}

                  {o.notes && <p className="small"><strong>Note:</strong> {o.notes}</p>}
                  <p className="small"><strong>Payment:</strong> {label(o.payment_method)} · {label(o.payment_status)}</p>

                  <div className="grid2">
                    <label className="field"><span>Order status</span>
                      <select value={o.order_status} disabled={o.order_status === 'cancelled'}
                        onChange={(e) => changeStatus(o, e.target.value)}>
                        {STATUSES.map((s) => <option key={s} value={s}>{label(s)}</option>)}
                      </select></label>
                    <label className="field"><span>Payment status</span>
                      <select value={o.payment_status} onChange={(e) => update(o, { payment_status: e.target.value })}>
                        {PAYMENT.map((s) => <option key={s} value={s}>{label(s)}</option>)}
                      </select></label>
                  </div>
                  {o.order_status === 'cancelled' && <p className="muted small">Cancelled orders are locked so stock counts stay accurate.</p>}

                  {phone && (
                    <a className="btn btn-ghost btn-sm" target="_blank" rel="noreferrer"
                      href={whatsappLink(phone, `Hello ${customer}, this is ${STORE.name} regarding your order #${o.order_number}.`)}>
                      Message on WhatsApp
                    </a>
                  )}
                </div>
              )}
            </div>
          )
        })}
      </div>
    </>
  )
}
