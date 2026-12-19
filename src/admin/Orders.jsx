import { STORE } from '../config'
import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { formatNaira, label, whatsappLink } from '../lib/utils'

const STATUSES = ['pending', 'confirmed', 'packed', 'out_for_delivery', 'delivered', 'cancelled']
const PAYMENT = ['unpaid', 'paid', 'failed', 'refunded']

export default function Orders() {
  const [orders, setOrders] = useState([])
  const [filter, setFilter] = useState('all')
  const [open, setOpen] = useState(null)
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
          const a = o.addresses
          const customer = a?.recipient || o.profiles?.full_name || 'Customer'
          const phone = a?.phone || o.profiles?.phone
          const isOpen = open === o.id
          return (
            <div className="card" key={o.id}>
              <div className="order-head" onClick={() => setOpen(isOpen ? null : o.id)}>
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
                      <strong>Deliver to:</strong> {a.recipient}, {a.street}, {a.city}, {a.state}<br />
                      <strong>Phone:</strong> {a.phone}
                    </p>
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
