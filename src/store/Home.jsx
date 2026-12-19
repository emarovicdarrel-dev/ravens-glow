import { STORE } from '../config'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import ProductCard, { CARD_SELECT } from './ProductCard'

export default function Home() {
  const [cats, setCats] = useState([])
  const [featured, setFeatured] = useState([])
  const [latest, setLatest] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    Promise.all([
      supabase.from('categories').select('name,slug').eq('is_active', true).order('sort_order'),
      supabase.from('products').select(CARD_SELECT).eq('is_active', true).eq('is_featured', true).order('created_at', { ascending: false }).limit(8),
      supabase.from('products').select(CARD_SELECT).eq('is_active', true).order('created_at', { ascending: false }).limit(8),
    ]).then(([c, f, l]) => {
      setCats(c.data || []); setFeatured(f.data || []); setLatest(l.data || [])
      setLoading(false)
    })
  }, [])

  return (
    <>
      <section className="sf-hero">
        <h1>Wears with presence.</h1>
        <p>Clothes, shoes and palms, selected by {STORE.name}.</p>
        <Link to="/shop" className="sf-btn sf-btn-light">Shop now</Link>
      </section>

      <div className="sf-tiles">
        {cats.map((c) => (
          <Link key={c.slug} to={`/shop?cat=${c.slug}`} className="sf-tile">{c.name}</Link>
        ))}
      </div>

      {loading && <p className="sf-muted">Loading…</p>}
      {featured.length > 0 && (
        <>
          <h2 className="sf-h2">Featured</h2>
          <div className="sf-grid">{featured.map((p) => <ProductCard key={p.id} p={p} />)}</div>
        </>
      )}
      {latest.length > 0 && (
        <>
          <h2 className="sf-h2">New arrivals</h2>
          <div className="sf-grid">{latest.map((p) => <ProductCard key={p.id} p={p} />)}</div>
        </>
      )}
      {!loading && latest.length === 0 && <p className="sf-muted">Products are coming soon.</p>}
    </>
  )
}
