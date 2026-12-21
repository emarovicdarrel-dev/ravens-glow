import { useEffect, useState } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { Capacitor } from '@capacitor/core'
import { supabase } from '../lib/supabase'
import { useAuth } from '../auth/AuthContext'
import { STORE } from '../config'
import { useCart } from './cart'
import { useWishlist } from './wishlist'
import { useInbox } from './inbox'
import Icon from './Icon'

const WHATSAPP = import.meta.env.VITE_WHATSAPP_NUMBER
const BAR_KEY = 'rg-hide-appbar'

export default function StoreLayout() {
  const { session, isAdmin } = useAuth()
  const { count } = useCart()
  const { count: wishCount } = useWishlist()
  const { unread } = useInbox()
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const [params] = useSearchParams()
  const [cats, setCats] = useState([])
  const [q, setQ] = useState('')
  const [hideBar, setHideBar] = useState(() => { try { return localStorage.getItem(BAR_KEY) === '1' } catch { return false } })
  const urlQ = params.get('q') || ''

  // Invite phone visitors to get the app (Android) or add the store to the Home Screen (iPhone).
  const ua = navigator.userAgent
  const isIOS = /iPhone|iPad|iPod/i.test(ua)
  const isAndroid = /Android/i.test(ua)
  const standalone = window.navigator.standalone === true || window.matchMedia?.('(display-mode: standalone)').matches
  const showBar = !Capacitor.isNativePlatform() && !standalone && (isIOS || isAndroid) && !hideBar && pathname !== '/app'
  function closeBar() {
    setHideBar(true)
    try { localStorage.setItem(BAR_KEY, '1') } catch { /* ignore */ }
  }

  useEffect(() => {
    supabase.from('categories').select('name,slug').eq('is_active', true).order('sort_order')
      .then(({ data }) => setCats(data || []))
  }, [])
  useEffect(() => { setQ(pathname === '/shop' ? urlQ : '') }, [pathname, urlQ])
  useEffect(() => { window.scrollTo(0, 0) }, [pathname])

  function search(e) {
    e.preventDefault()
    const t = q.trim()
    navigate(t ? `/shop?q=${encodeURIComponent(t)}` : '/shop')
  }
  const activeCat = pathname === '/shop' ? params.get('cat') || '' : null

  return (
    <div className="sf">
      <header className="sf-header">
        {showBar && (
          <div className="sf-appbar">
            <Link to="/app">
              {isIOS ? `Add ${STORE.name} to your Home Screen` : `Get the ${STORE.name} app`}
              <span>{isIOS ? 'How' : 'Download'}</span>
            </Link>
            <button onClick={closeBar} aria-label="Close">×</button>
          </div>
        )}
        <div className="sf-topline">Pay online or on delivery</div>
        <div className="sf-header-in">
          <Link to="/" className="sf-brand">{STORE.first}<span>{STORE.second}</span></Link>
          <form className="sf-searchbar" onSubmit={search} role="search">
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search products…" aria-label="Search products" />
            <button aria-label="Search"><Icon name="search" size={20} /></button>
          </form>
          <div className="sf-acts">
            {isAdmin && <Link to="/admin" className="sf-act sf-admin">Admin</Link>}
            <Link to="/wishlist" className="sf-act"><Icon name="heart" /><span className="lbl">Wishlist</span></Link>
            <Link to="/account" className="sf-act"><Icon name="user" /><span className="lbl">{session ? 'Account' : 'Sign in'}</span></Link>
            <Link to="/cart" className="sf-act">
              <Icon name="cart" /><span className="lbl">Cart</span>
              {count > 0 && <span className="sf-count">{count}</span>}
            </Link>
          </div>
        </div>
        <nav className="sf-catbar" aria-label="Categories">
          <div className="sf-catbar-in">
            <Link to="/shop" className={`sf-catlink ${activeCat === '' ? 'active' : ''}`}>All</Link>
            {cats.map((c) => (
              <Link key={c.slug} to={`/shop?cat=${c.slug}`} className={`sf-catlink ${activeCat === c.slug ? 'active' : ''}`}>{c.name}</Link>
            ))}
          </div>
        </nav>
      </header>

      <main className="sf-main"><Outlet context={{ cats }} /></main>

      <footer className="sf-footer">
        <div className="sf-footer-in">
          <div>
            <div className="sf-brand sf-brand-foot">{STORE.first}<span>{STORE.second}</span></div>
            <p>{STORE.intro}</p>
          </div>
          <div>
            <h4>Shop</h4>
            {cats.map((c) => <Link key={c.slug} to={`/shop?cat=${c.slug}`}>{c.name}</Link>)}
          </div>
          <div>
            <h4>Help</h4>
            <Link to="/help">Help &amp; support</Link>
            <Link to="/orders">My orders</Link>
            <Link to="/wishlist">Wishlist</Link>
            <Link to="/app">Get the app</Link>
            <Link to="/privacy">Privacy policy</Link>
          </div>
          <div>
            <h4>Contact</h4>
            {WHATSAPP
              ? <a href={`https://wa.me/${WHATSAPP}`} target="_blank" rel="noreferrer">Chat on WhatsApp</a>
              : <span>Contact details coming soon</span>}
          </div>
        </div>
        <div className="sf-copy">© {new Date().getFullYear()} {STORE.name}. All rights reserved.</div>
      </footer>

      <nav className="sf-bnav" aria-label="Main">
        <NavLink to="/" end><Icon name="home" /><span>Home</span></NavLink>
        <NavLink to="/shop"><Icon name="grid" /><span>Shop</span></NavLink>
        <NavLink to="/cart"><Icon name="cart" /><span>Cart</span>{count > 0 && <b className="sf-bcount">{count}</b>}</NavLink>
        <NavLink to="/wishlist"><Icon name="heart" /><span>Wishlist</span>{wishCount > 0 && <b className="sf-bcount">{wishCount}</b>}</NavLink>
        <NavLink to="/account"><Icon name="user" /><span>Account</span>{unread > 0 && <b className="sf-bcount">{unread}</b>}</NavLink>
      </nav>
    </div>
  )
}
