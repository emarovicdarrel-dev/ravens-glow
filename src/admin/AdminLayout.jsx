import { NavLink, Outlet } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
import { STORE } from '../config'

export default function AdminLayout() {
  const { signOut } = useAuth()
  return (
    <div className="shell">
      <header className="topbar">
        <div className="brand">{STORE.first}<span>{STORE.second}</span></div>
        <nav className="nav">
          <NavLink to="/admin/products">Products</NavLink>
          <NavLink to="/admin/categories">Categories</NavLink>
          <NavLink to="/admin/orders">Orders</NavLink>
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
