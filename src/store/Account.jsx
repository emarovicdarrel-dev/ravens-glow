import { Link, Navigate } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
import Icon from './Icon'
import { useWishlist } from './wishlist'
import { useInbox } from './inbox'

const WHATSAPP = import.meta.env.VITE_WHATSAPP_NUMBER

function Row({ to, icon, children, badge }) {
  return (
    <Link to={to} className="sf-mrow">
      <Icon name={icon} size={20} />
      <span className="grow">{children}</span>
      {badge ? <span className="sf-mbadge">{badge}</span> : null}
      <span className="chev">›</span>
    </Link>
  )
}

export default function Account() {
  const { session, profile, loading, signOut } = useAuth()
  const { count } = useWishlist()
  const { unread } = useInbox()

  if (loading) return <p className="sf-muted">Loading…</p>
  if (!session) return <Navigate to="/account/login" replace />

  const first = (profile?.full_name || '').trim().split(' ')[0] || 'there'
  return (
    <>
      <div className="sf-box">
        <h1 className="sf-h1">Welcome, {first}!</h1>
        <div className="sf-muted small">{session.user.email}</div>
      </div>

      {WHATSAPP && (
        <a className="sf-btn sf-btn-whatsapp sf-block" href={`https://wa.me/${WHATSAPP}`} target="_blank" rel="noreferrer">Chat with us on WhatsApp</a>
      )}

      <div className="sf-mgroup">
        <div className="sf-mhead">Need assistance?</div>
        <Row to="/help" icon="help">Help &amp; support</Row>
      </div>

      <div className="sf-mgroup">
        <div className="sf-mhead">My account</div>
        <Row to="/orders" icon="box">Orders</Row>
        <Row to="/inbox" icon="mail" badge={unread || null}>Inbox</Row>
        <Row to="/wishlist" icon="heart" badge={count || null}>Wishlist</Row>
        <Row to="/recent" icon="clock">Recently viewed</Row>
      </div>

      <div className="sf-mgroup">
        <div className="sf-mhead">My settings</div>
        <Row to="/account/addresses" icon="pin">Address book</Row>
        <Row to="/account/profile" icon="user">Account management</Row>
        <Row to="/account/notifications" icon="bell">Notification preferences</Row>
        <Row to="/privacy" icon="shield">Privacy policy</Row>
      </div>

      <button className="sf-btn sf-btn-ghost sf-block" onClick={signOut}>Log out</button>
    </>
  )
}
