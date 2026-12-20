import { useEffect, useState } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useAuth } from '../auth/AuthContext'
import { useWishlist } from './wishlist'
import ProductCard, { CARD_SELECT } from './ProductCard'

export default function Wishlist() {
  const { session, loading } = useAuth()
  const { ids, ready } = useWishlist()
  const [items, setItems] = useState([])
  const [busy, setBusy] = useState(true)

  useEffect(() => {
    if (!session) return
    supabase.from('wishlist_items').select(`created_at, products(${CARD_SELECT})`)
      .order('created_at', { ascending: false })
      .then(({ data }) => { setItems((data || []).map((r) => r.products).filter(Boolean)); setBusy(false) })
  }, [session?.user?.id])

  if (loading) return <p className="sf-muted">Loading…</p>
  if (!session) return <Navigate to="/account/login" state={{ from: '/wishlist' }} replace />

  const shown = ready ? items.filter((p) => ids.has(p.id)) : items
  return (
    <>
      <h1 className="sf-h1">Wishlist</h1>
      {busy && <p className="sf-muted">Loading…</p>}
      {!busy && shown.length === 0 && (
        <div className="sf-empty">
          <p className="sf-muted">Tap the heart on any product to save it here.</p>
          <Link to="/shop" className="sf-btn sf-btn-dark">Browse the shop</Link>
        </div>
      )}
      <div className="sf-grid">{shown.map((p) => <ProductCard key={p.id} p={p} />)}</div>
    </>
  )
}
