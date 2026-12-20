import { useEffect, useState } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { formatNaira, label } from '../lib/utils'
import { useAuth } from '../auth/AuthContext'
import PushToggle from '../components/PushToggle'

export default function Account() {
  const { session, profile, loading: authLoading, signOut } = useAuth()
  const [orders, setOrders] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!session) return
    supabase.from('orders').select('id,order_number,total,order_status,payment_status,created_at')
      .order('created_at', { ascending: false })
      .then(({ data }) => { setOrders(data || []); setLoading(false) })
  }, [session?.user?.id])

  if (authLoading) return <p className="sf-muted">Loading…</p>
  if (!session) return <Navigate to="/account/login" replace />

  return (
    <>
      <div className="sf-row">
        <div>
          <h1 className="sf-h1">My account</h1>
          <div className="sf-muted small">{profile?.full_name} · {session.user.email}</div>
        </div>
        <button className="sf-btn sf-btn-ghost" onClick={signOut}>Sign out</button>
      </div>

      <PushToggle title="Notifications" hint="Get an alert when your order status changes, and hear about new arrivals and offers." />

      <h2 className="sf-h2">My orders</h2>
      {loading && <p className="sf-muted">Loading…</p>}
      {!loading && orders.length === 0 && <p className="sf-muted">You have not placed any orders yet.</p>}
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
