import { useEffect, useState } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { formatNaira, label } from '../lib/utils'
import { useAuth } from '../auth/AuthContext'

export default function MyOrders() {
  const { session, loading: authLoading } = useAuth()
  const [orders, setOrders] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!session) return
    supabase.from('orders').select('id,order_number,total,order_status,payment_status,created_at')
      .order('created_at', { ascending: false })
      .then(({ data }) => { setOrders(data || []); setLoading(false) })
  }, [session?.user?.id])

  if (authLoading) return <p className="sf-muted">Loading…</p>
  if (!session) return <Navigate to="/account/login" state={{ from: '/orders' }} replace />

  return (
    <>
      <h1 className="sf-h1">My orders</h1>
      {loading && <p className="sf-muted">Loading…</p>}
      {!loading && orders.length === 0 && (
        <div className="sf-empty"><p className="sf-muted">You have not placed any orders yet.</p><Link to="/shop" className="sf-btn sf-btn-dark">Start shopping</Link></div>
      )}
      <div className="sf-lines">
        {orders.map((o) => (
          <Link key={o.id} to={`/order/${o.id}`} className="sf-box sf-order">
            <div>
              <strong>#{o.order_number}</strong>
              <div className="sf-muted small">{new Date(o.created_at).toLocaleDateString()}</div>
            </div>
            <div className="sf-right">
              <strong>{formatNaira(o.total)}</strong>
              <div className="small">{label(o.order_status)} · {label(o.payment_status)}</div>
            </div>
          </Link>
        ))}
      </div>
    </>
  )
}
