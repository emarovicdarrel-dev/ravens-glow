import { useEffect, useState } from 'react'
import { Link, useOutletContext, useSearchParams } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import ProductCard, { CARD_SELECT } from './ProductCard'

export default function Shop() {
  const { cats } = useOutletContext()
  const [params, setParams] = useSearchParams()
  const cat = params.get('cat') || ''
  const q = params.get('q') || ''
  const sort = params.get('sort') || 'new'
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    setLoading(true)
    setError('')
    const select = cat ? CARD_SELECT.replace('categories(', 'categories!inner(') : CARD_SELECT
    let query = supabase.from('products').select(select).eq('is_active', true).limit(60)
    if (sort === 'low') query = query.order('base_price', { ascending: true })
    else if (sort === 'high') query = query.order('base_price', { ascending: false })
    else query = query.order('created_at', { ascending: false })
    if (cat) query = query.eq('categories.slug', cat)
    if (q) query = query.ilike('name', `%${q.replace(/[%_]/g, '')}%`)
    query.then(({ data, error }) => {
      if (error) setError(error.message)
      else setItems(data)
      setLoading(false)
    })
  }, [cat, q, sort])

  function setParam(k, v) {
    const n = new URLSearchParams(params)
    v ? n.set(k, v) : n.delete(k)
    setParams(n)
  }

  const title = q ? `Results for “${q}”` : cat ? (cats.find((c) => c.slug === cat)?.name || 'Shop') : 'All products'

  return (
    <>
      <h1 className="sf-h1">{title}</h1>
      <div className="sf-toolbar">
        <span className="sf-muted small">
          {loading ? 'Loading…' : `${items.length} product${items.length === 1 ? '' : 's'}`}
          {q && <> · <Link to="/shop" className="sf-link-btn">Clear search</Link></>}
        </span>
        <select className="sf-select" value={sort} onChange={(e) => setParam('sort', e.target.value === 'new' ? '' : e.target.value)} aria-label="Sort products">
          <option value="new">Newest</option>
          <option value="low">Price: low to high</option>
          <option value="high">Price: high to low</option>
        </select>
      </div>
      {error && <div className="sf-error">{error}</div>}
      {!loading && items.length === 0 && <p className="sf-muted">No products found.</p>}
      <div className="sf-grid">{items.map((p) => <ProductCard key={p.id} p={p} />)}</div>
    </>
  )
}
