import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { formatNaira } from '../lib/utils'

export default function Products() {
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [q, setQ] = useState('')

  async function load() {
    const { data, error } = await supabase
      .from('products')
      .select('id,name,base_price,sale_price,is_active,categories(name),product_images(url,sort_order),product_variants(stock_qty)')
      .order('created_at', { ascending: false })
    if (error) setError(error.message)
    else setItems(data)
    setLoading(false)
  }
  useEffect(() => { load() }, [])

  async function toggleActive(p) {
    const { error } = await supabase.from('products').update({ is_active: !p.is_active }).eq('id', p.id)
    if (error) setError(error.message)
    else load()
  }

  const shown = items.filter((p) => p.name.toLowerCase().includes(q.toLowerCase()))

  return (
    <>
      <div className="page-head">
        <h1>Products</h1>
        <Link className="btn btn-primary" to="/admin/products/new">+ Add product</Link>
      </div>

      <input className="search" placeholder="Search products…" value={q} onChange={(e) => setQ(e.target.value)} />
      {error && <div className="error">{error}</div>}
      {loading && <p className="muted">Loading…</p>}
      {!loading && shown.length === 0 && <p className="muted">No products yet. Add your first product to get started.</p>}

      <div className="list">
        {shown.map((p) => {
          const cover = [...(p.product_images || [])].sort((a, b) => a.sort_order - b.sort_order)[0]
          const stock = (p.product_variants || []).reduce((n, v) => n + v.stock_qty, 0)
          return (
            <div className="card item" key={p.id}>
              {cover ? <img className="thumb" src={cover.url} alt="" /> : <div className="thumb thumb-empty">No image</div>}
              <div className="item-main">
                <Link to={`/admin/products/${p.id}`} className="item-title">{p.name}</Link>
                <div className="muted small">{p.categories?.name} · {p.product_variants?.length || 0} variants · {stock} in stock</div>
                <div>
                  {p.sale_price != null
                    ? <><strong>{formatNaira(p.sale_price)}</strong> <s className="muted">{formatNaira(p.base_price)}</s></>
                    : <strong>{formatNaira(p.base_price)}</strong>}
                </div>
              </div>
              <button className={`badge ${p.is_active ? 'ok' : 'off'}`} onClick={() => toggleActive(p)}>
                {p.is_active ? 'Live' : 'Hidden'}
              </button>
            </div>
          )
        })}
      </div>
    </>
  )
}
