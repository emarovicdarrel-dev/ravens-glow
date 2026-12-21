import { useEffect, useState } from 'react'
import { NavLink, Outlet } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useAuth } from '../auth/AuthContext'
import { STORE } from '../config'

export default function AdminLayout() {
  const { signOut } = useAuth()
  const [newOrders, setNewOrders] = useState(0)

  // Orders waiting to be confirmed: pay-on-delivery orders, and online orders that are paid.
  useEffect(() => {
    let alive = true
    async function check() {
      const { count } = await supabase.from('orders').select('id', { count: 'exact', head: true })
        .eq('order_status', 'pending')
        .or('payment_method.eq.cash_on_delivery,payment_status.eq.paid')
      if (alive) setNewOrders(count || 0)
    }
    check()
    const t = setInterval(check, 30000)
    return () => { alive = false; clearInterval(t) }
  }, [])

  return (
    <div className="shell">
      <header className="topbar">
        <div className="brand">{STORE.first}<span>{STORE.second}</span></div>
        <nav className="nav">
          <NavLink to="/admin/products">Products</NavLink>
          <NavLink to="/admin/categories">Categories</NavLink>
          <NavLink to="/admin/orders">Orders{newOrders > 0 && <span className="nav-badge">{newOrders}</span>}</NavLink>
          <NavLink to="/admin/delivery">Delivery</NavLink>
          <NavLink to="/admin/reviews">Reviews</NavLink>
          <NavLink to="/admin/notify">Notify</NavLink>
        </nav>
        <button className="btn btn-ghost btn-sm" onClick={signOut}>Sign out</button>
      </header>
      <main className="container">
        <Outlet />
      </main>
    </div>
  )
}
