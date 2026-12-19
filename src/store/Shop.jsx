import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import ProductCard, { CARD_SELECT } from './ProductCard'

export default function Shop() {
  const [params, setParams] = useSearchParams()
  const cat = params.get('cat') || ''
  const q = params.get('q') || ''
  const [search, setSearch] = useState(q)
  const [cats, setCats] = useState([])
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    supabase.from('categories').select('name,slug').eq('is_active', true).order('sort_order')
      .then(({ data }) => setCats(data || []))
  }, [])

  useEffect(() => {
    setLoading(true)
    setError('')
    const select = cat ? CARD_SELECT.replace('categories(', 'categories!inner(') : CARD_SELECT
    let query = supabase.from('products').select(select).eq('is_active', true)
      .order('created_at', { ascending: false }).limit(60)
    if (cat) query = query.eq('categories.slug', cat)
    if (q) query = query.ilike('name', `%${q.replace(/[%_]/g, '')}%`)
    query.then(({ data, error }) => {
      if (error) setError(error.message)
      else setItems(data)
      setLoading(false)
    })
  }, [cat, q])

  function setParam(k, v) {
    const n = new URLSearchParams(params)
    v ? n.set(k, v) : n.delete(k)
    setParams(n)
  }

  return (
    <>
      <h1 className="sf-h1">Shop</h1>
      <form className="sf-search" onSubmit={(e) => { e.preventDefault(); setParam('q', search.trim()) }}>
        <input className="sf-input" placeholder="Search products…" value={search} onChange={(e) => setSearch(e.target.value)} />
        <button className="sf-btn sf-btn-dark">Search</button>
      </form>
      <div className="sf-chips">
        <button className={`sf-chip ${!cat ? 'active' : ''}`} onClick={() => setParam('cat', '')}>All</button>
        {cats.map((c) => (
          <button key={c.slug} className={`sf-chip ${cat === c.slug ? 'active' : ''}`} onClick={() => setParam('cat', c.slug)}>{c.name}</button>
        ))}
      </div>
      {error && <div className="sf-error">{error}</div>}
      {loading && <p className="sf-muted">Loading…</p>}
      {!loading && items.length === 0 && <p className="sf-muted">No products found.</p>}
      <div className="sf-grid">{items.map((p) => <ProductCard key={p.id} p={p} />)}</div>
    </>
  )
}
