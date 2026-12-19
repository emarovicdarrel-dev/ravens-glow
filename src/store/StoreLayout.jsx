import { STORE } from '../config'
import { Link, NavLink, Outlet } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
import { useCart } from './cart'

const WHATSAPP = import.meta.env.VITE_WHATSAPP_NUMBER

export default function StoreLayout() {
  const { session, isAdmin } = useAuth()
  const { count } = useCart()
  return (
    <div className="sf">
      <header className="sf-header">
        <div className="sf-header-in">
          <Link to="/" className="sf-brand">{STORE.first}<span>{STORE.second}</span></Link>
          <nav className="sf-nav">
            <NavLink to="/shop">Shop</NavLink>
            {isAdmin && <NavLink to="/admin">Admin</NavLink>}
          </nav>
          <Link to="/account" className="sf-link">{session ? 'Account' : 'Sign in'}</Link>
          <Link to="/cart" className="sf-link sf-cart">
            Cart{count > 0 && <span className="sf-count">{count}</span>}
          </Link>
        </div>
      </header>
      <main className="sf-main"><Outlet /></main>
      <footer className="sf-footer">
        <div>© {new Date().getFullYear()} {STORE.name}</div>
        {WHATSAPP && (
          <a href={`https://wa.me/${WHATSAPP}`} target="_blank" rel="noreferrer">Chat with us on WhatsApp</a>
        )}
      </footer>
    </div>
  )
}
